import { eq } from "drizzle-orm";
import { hasApolloKey, hasHunterKey, shouldUseLiveIntegrations } from "@/lib/config/env";
import { getSettings } from "@/lib/config/settings";
import { db } from "@/lib/db";
import { companies, contacts, leads } from "@/lib/db/schema";
import { advanceLeadStage } from "@/lib/pipeline/history";
import { safeHttpUrl } from "@/lib/security/crypto";

const DECISION_TITLE =
  /\b(founder|co-?founder|ceo|cto|cio|chief\s+technology|chief\s+information|vp|vice\s+president|head\s+of\s+(engineering|technology|it|product)|director\s+of\s+(engineering|it|technology)|engineering\s+manager)\b/i;

type FoundContact = {
  name: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  confidence: number | null;
  linkedinUrl: string | null;
  seniority: string | null;
  department: string | null;
  source: string;
};

function demoDecisionMakers(domain: string, companyName: string): FoundContact[] {
  const slug = companyName.split(" ")[0] || "Team";
  return [
    {
      name: "Priya Menon",
      title: "CTO",
      email: `priya.menon@${domain}`,
      phone: null,
      confidence: 90,
      linkedinUrl: `https://www.linkedin.com/in/priya-menon-${slug.toLowerCase()}`,
      seniority: "executive",
      department: "engineering",
      source: "demo",
    },
    {
      name: "James Okonkwo",
      title: "VP Engineering",
      email: `james.okonkwo@${domain}`,
      phone: null,
      confidence: 82,
      linkedinUrl: null,
      seniority: "vp",
      department: "engineering",
      source: "demo",
    },
    {
      name: `${slug} Founder`,
      title: "Founder & CEO",
      email: `founder@${domain}`,
      phone: null,
      confidence: 70,
      linkedinUrl: null,
      seniority: "executive",
      department: "executive",
      source: "demo",
    },
  ];
}

async function hunterSearch(domain: string): Promise<FoundContact[]> {
  if (!hasHunterKey()) return [];
  const url = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(
    domain
  )}&department=executive,it&seniority=executive,senior&api_key=${process.env.HUNTER_API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json();
  const emails = json?.data?.emails || [];
  return emails.map(
    (e: {
      first_name?: string;
      last_name?: string;
      position?: string;
      value?: string;
      phone_number?: string;
      confidence?: number;
      linkedin?: string;
      seniority?: string;
      department?: string;
    }) => ({
      name: [e.first_name, e.last_name].filter(Boolean).join(" ") || null,
      title: e.position || null,
      email: e.value || null,
      phone: e.phone_number || null,
      confidence: e.confidence ?? null,
      linkedinUrl: safeHttpUrl(e.linkedin || null),
      seniority: e.seniority || null,
      department: e.department || null,
      source: "hunter",
    })
  );
}

async function apolloSearch(domain: string, companyName?: string): Promise<FoundContact[]> {
  if (!hasApolloKey()) return [];
  try {
    const res = await fetch("https://api.apollo.io/api/v1/mixed_people/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
        "X-Api-Key": process.env.APOLLO_API_KEY!,
      },
      body: JSON.stringify({
        q_organization_domains: domain,
        ...(companyName ? { q_organization_name: companyName } : {}),
        person_titles: [
          "founder",
          "cto",
          "cio",
          "vp engineering",
          "head of engineering",
          "head of it",
          "chief technology officer",
        ],
        page: 1,
        per_page: 10,
      }),
    });
    if (!res.ok) return [];
    const json = await res.json();
    const people = json?.people || [];
    return people.map(
      (p: {
        name?: string;
        title?: string;
        email?: string;
        phone_numbers?: Array<{ raw_number?: string }>;
        linkedin_url?: string;
        seniority?: string;
      }) => ({
        name: p.name || null,
        title: p.title || null,
        email: p.email || null,
        phone: p.phone_numbers?.[0]?.raw_number || null,
        confidence: p.email ? 75 : 40,
        linkedinUrl: safeHttpUrl(p.linkedin_url || null),
        seniority: p.seniority || null,
        department: "engineering",
        source: "apollo",
      })
    );
  } catch (err) {
    console.error("Apollo search failed", err);
    return [];
  }
}

function rank(c: FoundContact) {
  const titleBoost = c.title && DECISION_TITLE.test(c.title) ? 100 : 0;
  return titleBoost + (c.confidence || 0) + (c.email ? 20 : 0);
}

export async function runDecisionMakerAgent(opts?: { leadId?: number; limit?: number }) {
  const settings = await getSettings();
  const live = shouldUseLiveIntegrations(settings.demoMode);
  const limit = opts?.limit ?? 25;

  let candidates = await db
    .select()
    .from(leads)
    .where(eq(leads.pipelineStage, "decision_makers"));
  if (opts?.leadId) candidates = candidates.filter((l) => l.id === opts.leadId);
  candidates = candidates.slice(0, limit);

  const results = [];
  for (const lead of candidates) {
    const company = (
      await db.select().from(companies).where(eq(companies.id, lead.companyId)).limit(1)
    )[0];
    if (!company?.domain) continue;

    let found: FoundContact[] = [];
    if (live) {
      const [hunter, apollo] = await Promise.all([
        hunterSearch(company.domain),
        apolloSearch(company.domain, company.name),
      ]);
      found = [...hunter, ...apollo];
    }
    if (!found.length) found = demoDecisionMakers(company.domain, company.name);

    // Prefer decision-maker titles
    found = found
      .filter((c) => c.email || c.linkedinUrl)
      .sort((a, b) => rank(b) - rank(a))
      .slice(0, 5);

    // Clear previous non-inbound contacts for refresh? Keep existing and add missing emails.
    const existing = await db.select().from(contacts).where(eq(contacts.leadId, lead.id));
    const existingEmails = new Set(existing.map((e) => e.email?.toLowerCase()).filter(Boolean));

    let primaryId: number | null = lead.primaryContactId;
    for (const [idx, person] of found.entries()) {
      if (person.email && existingEmails.has(person.email.toLowerCase())) continue;
      const [row] = await db
        .insert(contacts)
        .values({
          leadId: lead.id,
          companyId: company.id,
          name: person.name,
          title: person.title,
          email: person.email,
          phone: person.phone,
          confidence: person.confidence,
          linkedinUrl: person.linkedinUrl,
          isPrimary: idx === 0 && !primaryId,
          seniority: person.seniority,
          department: person.department,
          source: person.source,
          isSample: lead.isSample || person.source === "demo",
        })
        .returning();
      if (!primaryId) primaryId = row.id;
    }

    if (primaryId) {
      await db.update(contacts).set({ isPrimary: false }).where(eq(contacts.leadId, lead.id));
      await db.update(contacts).set({ isPrimary: true }).where(eq(contacts.id, primaryId));
    }

    await db
      .update(leads)
      .set({
        primaryContactId: primaryId,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(leads.id, lead.id));

    await advanceLeadStage(lead.id, "qualification", `Found ${found.length} contacts`);
    results.push({ leadId: lead.id, contacts: found.length, primaryContactId: primaryId });
  }

  return { agent: "decision_makers", processed: results.length, results, demoMode: !live };
}
