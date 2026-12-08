import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  companies,
  contacts,
  emailEvents,
  emails,
  leads,
  postings,
  stageHistory,
} from "@/lib/db/schema";
import { csvEscape, safeHttpUrl } from "@/lib/security/crypto";

function safeJsonArray(raw: string | null | undefined) {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function listLeads(filters?: {
  q?: string;
  status?: string;
  source?: string;
  stage?: string;
  segment?: string;
  minScore?: number;
}) {
  const rows = await db
    .select({
      lead: leads,
      company: companies,
    })
    .from(leads)
    .innerJoin(companies, eq(leads.companyId, companies.id))
    .orderBy(desc(leads.score), desc(leads.updatedAt));

  return rows
    .filter(({ lead, company }) => {
      if (filters?.status && lead.status !== filters.status) return false;
      if (filters?.source && lead.source !== filters.source) return false;
      if (filters?.stage && lead.pipelineStage !== filters.stage) return false;
      if (filters?.segment) {
        const segs = safeJsonArray(lead.segments).map(String);
        if (!segs.includes(filters.segment)) return false;
      }
      if (filters?.minScore != null && (lead.score ?? 0) < filters.minScore) return false;
      if (filters?.q) {
        const q = filters.q.toLowerCase();
        const hay = `${company.name} ${company.domain} ${lead.source} ${lead.status} ${lead.pipelineStage}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map(({ lead, company }) => ({
      id: lead.id,
      status: lead.status,
      score: lead.score,
      scoreReasons: safeJsonArray(lead.scoreReasons),
      source: lead.source,
      isSample: lead.isSample,
      postingCount: lead.postingCount,
      pipelineStage: lead.pipelineStage,
      segments: safeJsonArray(lead.segments),
      serviceCategories: safeJsonArray(lead.serviceCategories),
      meetingBooked: lead.meetingBooked,
      positiveReply: lead.positiveReply,
      lastActivityAt: lead.lastActivityAt,
      createdAt: lead.createdAt,
      company: {
        id: company.id,
        name: company.name,
        domain: company.domain,
        website: company.website,
        isAgency: company.isAgency,
        headcountRange: company.headcountRange,
      },
    }));
}

export async function getLeadDetail(id: number) {
  const rows = await db
    .select({ lead: leads, company: companies })
    .from(leads)
    .innerJoin(companies, eq(leads.companyId, companies.id))
    .where(eq(leads.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const leadPostings = await db
    .select()
    .from(postings)
    .where(eq(postings.leadId, id))
    .orderBy(desc(postings.postedAt));
  const leadContacts = await db.select().from(contacts).where(eq(contacts.leadId, id));
  const leadEmails = await db
    .select()
    .from(emails)
    .where(eq(emails.leadId, id))
    .orderBy(emails.sequence);
  const events = await db
    .select()
    .from(emailEvents)
    .where(eq(emailEvents.leadId, id))
    .orderBy(desc(emailEvents.createdAt));
  const history = await db
    .select()
    .from(stageHistory)
    .where(eq(stageHistory.leadId, id))
    .orderBy(stageHistory.id);

  let researchProfile = {};
  try {
    researchProfile = JSON.parse(row.company.researchProfile || "{}");
  } catch {
    researchProfile = {};
  }

  return {
    id: row.lead.id,
    status: row.lead.status,
    score: row.lead.score,
    scoreReasons: safeJsonArray(row.lead.scoreReasons),
    source: row.lead.source,
    isSample: row.lead.isSample,
    postingCount: row.lead.postingCount,
    pipelineStage: row.lead.pipelineStage,
    segments: safeJsonArray(row.lead.segments),
    serviceCategories: safeJsonArray(row.lead.serviceCategories),
    primaryContactId: row.lead.primaryContactId,
    meetingBooked: row.lead.meetingBooked,
    positiveReply: row.lead.positiveReply,
    lastActivityAt: row.lead.lastActivityAt,
    createdAt: row.lead.createdAt,
    company: {
      ...row.company,
      researchProfile,
      servicesOffered: safeJsonArray(row.company.servicesOffered),
    },
    postings: leadPostings.map((p) => ({ ...p, url: safeHttpUrl(p.url) })),
    contacts: leadContacts,
    emails: leadEmails,
    events,
    stageHistory: history,
  };
}

export function leadsToCsv(rows: Awaited<ReturnType<typeof listLeads>>) {
  const header = [
    "id",
    "company",
    "domain",
    "status",
    "pipeline_stage",
    "segments",
    "score",
    "source",
    "posting_count",
    "is_sample",
    "last_activity_at",
  ];
  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        csvEscape(row.company.name),
        csvEscape(row.company.domain || ""),
        row.status,
        row.pipelineStage,
        csvEscape(row.segments.join("|")),
        row.score ?? "",
        row.source,
        row.postingCount,
        row.isSample ? "yes" : "no",
        row.lastActivityAt || "",
      ].join(",")
    );
  }
  return lines.join("\n");
}

export async function approvalQueue() {
  const rows = await db
    .select({
      email: emails,
      lead: leads,
      company: companies,
      contact: contacts,
    })
    .from(emails)
    .innerJoin(leads, eq(emails.leadId, leads.id))
    .innerJoin(companies, eq(leads.companyId, companies.id))
    .leftJoin(contacts, eq(emails.contactId, contacts.id))
    .where(eq(emails.status, "draft"))
    .orderBy(desc(leads.score), emails.sequence);

  return rows
    .filter((r) => r.email.sequence === 1 || r.email.status === "draft")
    .map((r) => ({
      id: r.email.id,
      sequence: r.email.sequence,
      subject: r.email.subject,
      body: r.email.body,
      status: r.email.status,
      linkedinConnectionNote: r.email.linkedinConnectionNote,
      linkedinFollowup: r.email.linkedinFollowup,
      linkedinMarkedSentAt: r.email.linkedinMarkedSentAt,
      leadId: r.lead.id,
      leadScore: r.lead.score,
      leadStatus: r.lead.status,
      pipelineStage: r.lead.pipelineStage,
      companyName: r.company.name,
      contactName: r.contact?.name || null,
      contactEmail: r.contact?.email || null,
      isSample: r.email.isSample,
    }));
}
