import { and, eq, inArray } from "drizzle-orm";
import { ImapFlow } from "imapflow";
import { hasImapConfig } from "@/lib/config/env";
import { db } from "@/lib/db";
import { contacts, emailEvents, emails, leads } from "@/lib/db/schema";

export async function pollReplies(opts?: { demoSimulate?: boolean }) {
  if (opts?.demoSimulate || !hasImapConfig()) {
    return { provider: "demo" as const, replies: 0, note: "IMAP not configured; no live poll" };
  }

  const client = new ImapFlow({
    host: process.env.IMAP_HOST!,
    port: Number(process.env.IMAP_PORT || 993),
    secure: process.env.IMAP_SECURE !== "false",
    auth: {
      user: process.env.IMAP_USER!,
      pass: process.env.IMAP_PASS!,
    },
    logger: false,
  });

  let replies = 0;
  try {
    await client.connect();
    const lock = await client.getMailboxLock("INBOX");
    try {
      const since = new Date(Date.now() - 14 * 86400000);
      for await (const msg of client.fetch(
        { seen: false, since },
        { envelope: true, source: true }
      )) {
        const from = msg.envelope?.from?.[0]?.address?.toLowerCase();
        if (!from) continue;
        const allContacts = await db.select().from(contacts);
        const contact = allContacts.find((c) => c.email?.toLowerCase() === from);
        if (!contact) continue;

        const leadRows = await db.select().from(leads).where(eq(leads.id, contact.leadId)).limit(1);
        const lead = leadRows[0];
        if (!lead || ["unsubscribed", "not_interested"].includes(lead.status)) continue;

        const thread = await db
          .select()
          .from(emails)
          .where(and(eq(emails.leadId, lead.id), inArray(emails.status, ["sent", "scheduled"])));
        const lastSent = thread.sort((a, b) => (b.sentAt || "").localeCompare(a.sentAt || ""))[0];
        if (!lastSent) continue;

        const already = await db
          .select()
          .from(emailEvents)
          .where(and(eq(emailEvents.emailId, lastSent.id), eq(emailEvents.type, "reply")))
          .limit(1);
        if (already[0]) continue;

        await db.insert(emailEvents).values({
          emailId: lastSent.id,
          leadId: lead.id,
          type: "reply",
          meta: JSON.stringify({
            from,
            subject: msg.envelope?.subject || null,
          }),
        });

        await db
          .update(emails)
          .set({ status: "cancelled", updatedAt: new Date().toISOString() })
          .where(and(eq(emails.leadId, lead.id), eq(emails.status, "scheduled")));

        await db
          .update(leads)
          .set({
            status: "replied",
            updatedAt: new Date().toISOString(),
            lastActivityAt: new Date().toISOString(),
          })
          .where(eq(leads.id, lead.id));

        replies += 1;
      }
    } finally {
      lock.release();
    }
    await client.logout();
  } catch (err) {
    return {
      provider: "imap" as const,
      replies,
      error: err instanceof Error ? err.message : "IMAP poll failed",
    };
  }

  return { provider: "imap" as const, replies };
}

export async function markLeadInterest(leadId: number, interested: boolean) {
  await db
    .update(leads)
    .set({
      status: interested ? "interested" : "not_interested",
      updatedAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
    })
    .where(eq(leads.id, leadId));

  if (!interested) {
    await db
      .update(emails)
      .set({ status: "cancelled", updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(emails.leadId, leadId),
          inArray(emails.status, ["scheduled", "approved", "draft"])
        )
      );
  }
}
