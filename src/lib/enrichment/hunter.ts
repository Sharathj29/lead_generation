import { eq } from "drizzle-orm";
import { hasHunterKey } from "@/lib/config/env";
import { db } from "@/lib/db";
import { companies, contacts, leads } from "@/lib/db/schema";

const DECISION_TITLES =
  /ceo|cto|vp|vice president|head of|director|engineering manager|founder|owner|chief/i;

function demoContacts(domain: string, companyName: string) {
  return [
    {
      name: "Alex Rivera",
      title: "VP Engineering",
      email: `alex.rivera@${domain}`,
      phone: null as string | null,
      confidence: 84,
    },
    {
      name: `${companyName.split(" ")[0]} Hiring`,
      title: "Engineering Manager",
      email: `hiring@${domain}`,
      phone: null as string | null,
      confidence: 61,
    },
  ];
}

export async function enrichLeadContacts(leadId: number, live: boolean) {
  const leadRows = await db.select().from(leads).where(eq(leads.id, leadId)).limit(1);
  const lead = leadRows[0];
  if (!lead) return { added: 0 };
  const companyRows = await db
    .select()
    .from(companies)
    .where(eq(companies.id, lead.companyId))
    .limit(1);
  const company = companyRows[0];
  if (!company?.domain) return { added: 0 };

  const existing = await db.select().from(contacts).where(eq(contacts.leadId, leadId));
  if (existing.length) return { added: 0, skipped: true };

  let people: Array<{
    name: string | null;
    title: string | null;
    email: string | null;
    phone: string | null;
    confidence: number | null;
  }> = [];

  if (live && hasHunterKey()) {
    try {
      const url = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(
        company.domain
      )}&api_key=${process.env.HUNTER_API_KEY}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        const emails = json?.data?.emails || [];
        people = emails.map(
          (e: {
            first_name?: string;
            last_name?: string;
            position?: string;
            value?: string;
            phone_number?: string;
            confidence?: number;
          }) => ({
            name: [e.first_name, e.last_name].filter(Boolean).join(" ") || null,
            title: e.position || null,
            email: e.value || null,
            phone: e.phone_number || null,
            confidence: e.confidence ?? null,
          })
        );
      }
    } catch (err) {
      console.error("Hunter enrichment failed", err);
    }
  }

  if (!people.length) {
    people = demoContacts(company.domain, company.name);
  }

  people.sort((a, b) => {
    const aScore = (a.title && DECISION_TITLES.test(a.title) ? 100 : 0) + (a.confidence || 0);
    const bScore = (b.title && DECISION_TITLES.test(b.title) ? 100 : 0) + (b.confidence || 0);
    return bScore - aScore;
  });

  let added = 0;
  for (const person of people.slice(0, 3)) {
    if (!person.email) continue;
    await db.insert(contacts).values({
      leadId,
      companyId: company.id,
      name: person.name,
      title: person.title,
      email: person.email,
      phone: person.phone,
      confidence: person.confidence,
      source: live && hasHunterKey() ? "hunter" : "demo",
      isSample: lead.isSample || !(live && hasHunterKey()),
    });
    added += 1;
  }

  return { added };
}
