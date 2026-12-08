import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { inboundLeads, inboundRateLimit } from "@/lib/db/schema";

const MAX_PER_WINDOW = Number(process.env.INBOUND_RATE_LIMIT || 5);
const MAX_LLM_PER_DAY = Number(process.env.INBOUND_LLM_DAILY_CAP || 20);

function windowStartIso() {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  return d.toISOString();
}

function dayKey() {
  return new Date().toISOString().slice(0, 10);
}

export async function checkInboundRateLimit(key: string) {
  const windowStart = windowStartIso();
  const rows = await db
    .select()
    .from(inboundRateLimit)
    .where(
      and(eq(inboundRateLimit.bucketKey, key), eq(inboundRateLimit.windowStart, windowStart))
    )
    .limit(1);
  const row = rows[0];
  if (!row) {
    await db.insert(inboundRateLimit).values({
      bucketKey: key,
      windowStart,
      hitCount: 1,
    });
    return { allowed: true, remaining: MAX_PER_WINDOW - 1 };
  }
  if (row.hitCount >= MAX_PER_WINDOW) {
    return { allowed: false, remaining: 0 };
  }
  await db
    .update(inboundRateLimit)
    .set({ hitCount: row.hitCount + 1 })
    .where(eq(inboundRateLimit.id, row.id));
  return { allowed: true, remaining: MAX_PER_WINDOW - row.hitCount - 1 };
}

export async function inboundLlmBudgetRemaining() {
  const day = dayKey();
  const rows = await db
    .select({ count: sql<number>`count(*)` })
    .from(inboundLeads)
    .where(sql`${inboundLeads.createdAt} LIKE ${day + "%"}`);
  const count = Number(rows[0]?.count || 0);
  return Math.max(0, MAX_LLM_PER_DAY - count);
}

export function isHoneypotFilled(value: unknown) {
  return typeof value === "string" && value.trim().length > 0;
}
