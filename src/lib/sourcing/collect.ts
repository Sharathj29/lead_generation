import { and, eq } from "drizzle-orm";
import { shouldUseLiveIntegrations } from "@/lib/config/env";
import { getSettings } from "@/lib/config/settings";
import { db } from "@/lib/db";
import { companies, leads, postings } from "@/lib/db/schema";
import { enrichLeadContacts } from "@/lib/enrichment/hunter";
import { searchFreelancer } from "@/lib/sourcing/freelancer";
import { searchJSearch } from "@/lib/sourcing/jsearch";
import type { RawPosting } from "@/lib/sourcing/types";
import { domainFromUrl, slugifyCompany } from "@/lib/utils";
import { safeHttpUrl } from "@/lib/security/crypto";
import { detectSegments } from "@/lib/pipeline/types";
import { recordStage } from "@/lib/pipeline/history";

const AGENCY_NAME =
  /\b(staffing|recruit(?:er|ing|ment)?|talent\s*solutions|manpower|placement|hire\s*hub)\b/i;

function normalizeCompanyKey(name: string, website?: string | null) {
  const domain = domainFromUrl(website || undefined);
  if (domain) return domain.toLowerCase();
  return slugifyCompany(name);
}

async function upsertCompany(raw: RawPosting) {
  const domain =
    domainFromUrl(raw.companyWebsite || undefined) ||
    `${slugifyCompany(raw.companyName)}.example`;
  const existing = await db
    .select()
    .from(companies)
    .where(eq(companies.domain, domain))
    .limit(1);
  if (existing[0]) return existing[0];

  const all = await db.select().from(companies);
  const byName = all.find((c) => c.name.toLowerCase() === raw.companyName.toLowerCase());
  if (byName) return byName;

  const [created] = await db
    .insert(companies)
    .values({
      name: raw.companyName,
      domain,
      website: safeHttpUrl(raw.companyWebsite) || (domain ? `https://${domain}` : null),
      isSample: !raw.externalId || raw.externalId.startsWith("demo-"),
      isAgency: AGENCY_NAME.test(raw.companyName),
    })
    .returning();
  return created;
}

async function ingestPosting(raw: RawPosting) {
  if (raw.externalId) {
    const dup = await db
      .select()
      .from(postings)
      .where(and(eq(postings.source, raw.source), eq(postings.externalId, raw.externalId)))
      .limit(1);
    if (dup[0]) return { created: false, leadId: dup[0].leadId, companyId: dup[0].companyId };
  }

  const company = await upsertCompany(raw);
  const existingLeads = await db.select().from(leads).where(eq(leads.companyId, company.id));
  let lead = existingLeads.sort((a, b) => b.id - a.id)[0];

  const segments = detectSegments(
    `${raw.title} ${raw.description || ""} ${raw.keywordMatched || ""}`
  );

  if (!lead) {
    const [created] = await db
      .insert(leads)
      .values({
        companyId: company.id,
        status: "new",
        source: raw.source,
        isSample: Boolean(company.isSample),
        postingCount: 1,
        pipelineStage: "discovery",
        segments: JSON.stringify(segments),
        lastActivityAt: new Date().toISOString(),
      })
      .returning();
    lead = created;
    await recordStage(lead.id, "discovery", "created", `source=${raw.source}`);
  } else {
    const existingSegments = (() => {
      try {
        const parsed = JSON.parse(lead.segments || "[]");
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    })();
    const mergedSegments = Array.from(new Set([...existingSegments, ...segments]));
    await db
      .update(leads)
      .set({
        postingCount: (lead.postingCount || 1) + 1,
        segments: JSON.stringify(mergedSegments),
        updatedAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString(),
        source: lead.source === "inbound" ? "inbound" : raw.source,
      })
      .where(eq(leads.id, lead.id));
    const refreshed = await db.select().from(leads).where(eq(leads.id, lead.id)).limit(1);
    lead = refreshed[0]!;
  }

  await db.insert(postings).values({
    leadId: lead.id,
    companyId: company.id,
    title: raw.title,
    description: raw.description || null,
    url: safeHttpUrl(raw.url),
    location: raw.location || null,
    source: raw.source,
    externalId: raw.externalId,
    postedAt: raw.postedAt || null,
    keywordMatched: raw.keywordMatched || null,
    isSample: Boolean(company.isSample),
  });

  return { created: true, leadId: lead.id, companyId: company.id };
}

export async function runSourcing(options?: { enrich?: boolean }) {
  const settings = await getSettings();
  const live = shouldUseLiveIntegrations(settings.demoMode);

  const [jsearch, freelancer] = await Promise.all([
    searchJSearch({
      keywords: settings.keywords,
      locations: settings.locations,
      recencyDays: settings.recencyDays,
      live,
    }),
    searchFreelancer({
      keywords: settings.keywords,
      live,
    }),
  ]);

  const all = [...jsearch.postings, ...freelancer.postings];
  const seen = new Set<string>();
  const unique: RawPosting[] = [];
  for (const p of all) {
    const key = `${normalizeCompanyKey(p.companyName, p.companyWebsite)}::${p.title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(p);
  }

  const leadIds = new Set<number>();
  let created = 0;
  for (const posting of unique) {
    const result = await ingestPosting(posting);
    if (result.created) created += 1;
    leadIds.add(result.leadId);
  }

  let enriched = 0;
  if (options?.enrich !== false) {
    for (const leadId of leadIds) {
      const res = await enrichLeadContacts(leadId, live);
      if (res.added) enriched += res.added;
    }
  }

  return {
    demoMode: !live,
    sources: {
      jsearch: {
        usedLive: jsearch.usedLive,
        count: jsearch.postings.length,
        error: jsearch.error,
      },
      freelancer: {
        usedLive: freelancer.usedLive,
        count: freelancer.postings.length,
        error: freelancer.error,
      },
    },
    ingested: created,
    leadsTouched: leadIds.size,
    enriched,
  };
}

export async function ingestInbound(input: {
  name: string;
  email: string;
  company: string;
  website?: string;
  message?: string;
  need?: string;
}) {
  const raw: RawPosting = {
    externalId: `inbound-${Date.now()}-${input.email}`,
    title: input.need
      ? `Inbound inquiry — ${input.need.slice(0, 80)}`
      : "Inbound inquiry from public form",
    description: (input.message || "Submitted via inbound lead form").slice(0, 2000),
    url: null,
    location: null,
    companyName: input.company.slice(0, 200),
    companyWebsite: safeHttpUrl(input.website || null),
    postedAt: new Date().toISOString(),
    source: "inbound",
    keywordMatched: input.need?.slice(0, 100) || null,
  };

  return ingestPosting(raw);
}
