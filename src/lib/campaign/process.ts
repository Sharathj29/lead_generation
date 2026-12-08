import { and, eq, inArray, sql } from "drizzle-orm";
import { shouldUseLiveIntegrations } from "@/lib/config/env";
import { getSettings } from "@/lib/config/settings";
import { db } from "@/lib/db";
import {
  campaignStatsDaily,
  contacts,
  emailEvents,
  emails,
  leads,
  suppressions,
} from "@/lib/db/schema";
import { getEmailTransport } from "@/lib/email/transport";
import { pollReplies } from "@/lib/email/replies";
import { signUnsubscribeToken } from "@/lib/security/crypto";

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

async function sentTodayCount() {
  const day = todayKey();
  const rows = await db
    .select()
    .from(campaignStatsDaily)
    .where(eq(campaignStatsDaily.day, day))
    .limit(1);
  return rows[0]?.sent ?? 0;
}

async function bumpStat(field: "sent" | "replies", by = 1) {
  const day = todayKey();
  const rows = await db
    .select()
    .from(campaignStatsDaily)
    .where(eq(campaignStatsDaily.day, day))
    .limit(1);
  const row = rows[0];
  if (!row) {
    await db.insert(campaignStatsDaily).values({
      day,
      sent: field === "sent" ? by : 0,
      replies: field === "replies" ? by : 0,
    });
    return;
  }
  await db
    .update(campaignStatsDaily)
    .set({
      sent: field === "sent" ? row.sent + by : row.sent,
      replies: field === "replies" ? row.replies + by : row.replies,
    })
    .where(eq(campaignStatsDaily.id, row.id));
}

export async function isSuppressed(email: string) {
  const rows = await db
    .select()
    .from(suppressions)
    .where(eq(suppressions.email, email.toLowerCase()))
    .limit(1);
  return Boolean(rows[0]);
}

export async function addSuppression(email: string, reason = "unsubscribe") {
  const normalized = email.toLowerCase().trim();
  if (!normalized) return;
  if (await isSuppressed(normalized)) return;
  await db.insert(suppressions).values({ email: normalized, reason });

  const contactRows = await db.select().from(contacts);
  for (const c of contactRows.filter((x) => x.email?.toLowerCase() === normalized)) {
    await db
      .update(leads)
      .set({
        status: "unsubscribed",
        updatedAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString(),
      })
      .where(eq(leads.id, c.leadId));
    await db
      .update(emails)
      .set({ status: "cancelled", updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(emails.leadId, c.leadId),
          inArray(emails.status, ["draft", "approved", "scheduled"])
        )
      );
  }
}

function unsubscribeUrlFor(email: string) {
  const base = (process.env.UNSUBSCRIBE_URL_BASE || "http://127.0.0.1:3847/api/unsubscribe").replace(
    /\/$/,
    ""
  );
  const token = signUnsubscribeToken(email);
  return `${base}?token=${encodeURIComponent(token)}`;
}

export async function sendApprovedEmails() {
  const settings = await getSettings();
  const live = shouldUseLiveIntegrations(settings.demoMode);
  const transport = getEmailTransport(!live);
  const cap = settings.dailySendCap;
  let remaining = Math.max(0, cap - (await sentTodayCount()));
  const sent: Array<{ emailId: number; ok: boolean; provider: string }> = [];

  const now = new Date().toISOString();
  const allCandidates = await db
    .select()
    .from(emails)
    .where(
      and(
        inArray(emails.status, ["approved", "scheduled"]),
        sql`(${emails.sequence} = 1 OR ${emails.scheduledFor} IS NULL OR ${emails.scheduledFor} <= ${now})`
      )
    );

  const candidates = allCandidates
    .filter((e) => {
      if (e.status === "scheduled" && e.scheduledFor && e.scheduledFor > now) return false;
      if (e.sequence > 1 && e.status === "approved") return true;
      if (e.sequence === 1 && e.status === "approved") return true;
      if (e.status === "scheduled" && e.scheduledFor && e.scheduledFor <= now) return true;
      return false;
    })
    .sort((a, b) => a.sequence - b.sequence || a.id - b.id);

  for (const email of candidates) {
    if (remaining <= 0) break;

    const leadRows = await db.select().from(leads).where(eq(leads.id, email.leadId)).limit(1);
    const lead = leadRows[0];
    if (!lead || ["replied", "interested", "not_interested", "unsubscribed"].includes(lead.status)) {
      await db
        .update(emails)
        .set({ status: "cancelled", updatedAt: new Date().toISOString() })
        .where(eq(emails.id, email.id));
      continue;
    }

    const contact = email.contactId
      ? (
          await db.select().from(contacts).where(eq(contacts.id, email.contactId)).limit(1)
        )[0]
      : (await db.select().from(contacts).where(eq(contacts.leadId, email.leadId)))[0];

    if (!contact?.email) continue;
    if (await isSuppressed(contact.email)) {
      await db
        .update(emails)
        .set({ status: "cancelled", updatedAt: new Date().toISOString() })
        .where(eq(emails.id, email.id));
      continue;
    }

    const result = await transport.send({
      to: contact.email,
      subject: email.subject,
      body: email.body,
      unsubscribeUrl: unsubscribeUrlFor(contact.email),
    });

    if (!result.ok) {
      sent.push({ emailId: email.id, ok: false, provider: result.provider });
      continue;
    }

    await db
      .update(emails)
      .set({
        status: "sent",
        sentAt: new Date().toISOString(),
        messageId: result.messageId || null,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(emails.id, email.id));

    await db.insert(emailEvents).values({
      emailId: email.id,
      leadId: email.leadId,
      type: "sent",
      meta: JSON.stringify({ provider: result.provider, messageId: result.messageId }),
    });

    await db
      .update(leads)
      .set({
        status: "sent",
        updatedAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString(),
      })
      .where(eq(leads.id, email.leadId));

    const followUps = (
      await db
        .select()
        .from(emails)
        .where(and(eq(emails.leadId, email.leadId), eq(emails.status, "draft")))
    ).filter((f) => f.sequence > email.sequence);

    for (const f of followUps) {
      await db
        .update(emails)
        .set({
          status: "scheduled",
          updatedAt: new Date().toISOString(),
        })
        .where(eq(emails.id, f.id));
    }

    await bumpStat("sent");
    remaining -= 1;
    sent.push({ emailId: email.id, ok: true, provider: result.provider });
  }

  return {
    transport: transport.name,
    sent: sent.filter((s) => s.ok).length,
    failed: sent.filter((s) => !s.ok).length,
    remainingCap: remaining,
    details: sent,
  };
}

export async function runCampaignTick() {
  const sendResult = await sendApprovedEmails();
  const replyResult = await pollReplies();
  if (replyResult.replies) await bumpStat("replies", replyResult.replies);
  return { sendResult, replyResult };
}

export async function getCampaignStats() {
  const rows = await db.select().from(campaignStatsDaily);
  const sent = rows.reduce((acc, r) => acc + r.sent, 0);
  const replies = rows.reduce((acc, r) => acc + r.replies, 0);

  const events = await db.select().from(emailEvents);
  const eventSent = events.filter((e) => e.type === "sent").length;
  const eventReplies = events.filter((e) => e.type === "reply").length;

  const totalSent = Math.max(sent, eventSent);
  const totalReplies = Math.max(replies, eventReplies);

  const allLeads = await db.select().from(leads);
  const byStatus = allLeads.reduce(
    (acc, lead) => {
      acc[lead.status] = (acc[lead.status] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const queue = await db
    .select()
    .from(emails)
    .where(inArray(emails.status, ["draft", "approved"]));

  return {
    sent: totalSent,
    replies: totalReplies,
    replyRate: totalSent ? totalReplies / totalSent : 0,
    byStatus,
    approvalQueue: queue.length,
    daily: rows.sort((a, b) => b.day.localeCompare(a.day)).slice(0, 14),
    sentToday: await sentTodayCount(),
    dailyCap: (await getSettings()).dailySendCap,
  };
}

export async function simulateDemoReply(leadId: number) {
  const leadRows = await db.select().from(leads).where(eq(leads.id, leadId)).limit(1);
  const lead = leadRows[0];
  if (!lead) throw new Error("Lead not found");
  const sentRows = await db
    .select()
    .from(emails)
    .where(and(eq(emails.leadId, leadId), eq(emails.status, "sent")));
  const sent = sentRows[0];
  if (!sent) throw new Error("No sent email to reply to");

  await db.insert(emailEvents).values({
    emailId: sent.id,
    leadId,
    type: "reply",
    meta: JSON.stringify({
      demo: true,
      snippet: "Thanks for reaching out — can we talk Thursday?",
    }),
  });

  await db
    .update(emails)
    .set({ status: "cancelled", updatedAt: new Date().toISOString() })
    .where(and(eq(emails.leadId, leadId), eq(emails.status, "scheduled")));

  await db
    .update(leads)
    .set({
      status: "replied",
      updatedAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
    })
    .where(eq(leads.id, leadId));

  await bumpStat("replies");
  return { ok: true };
}
