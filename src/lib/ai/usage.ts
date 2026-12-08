import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { llmUsageDaily } from "@/lib/db/schema";

function dayKey() {
  return new Date().toISOString().slice(0, 10);
}

export async function llmCallsToday() {
  const day = dayKey();
  const rows = await db.select().from(llmUsageDaily).where(eq(llmUsageDaily.day, day)).limit(1);
  return rows[0]?.callCount ?? 0;
}

export async function canCallLlm() {
  const cap = Number(process.env.LLM_DAILY_CAP || 200);
  return (await llmCallsToday()) < cap;
}

export async function recordLlmCall(count = 1) {
  const day = dayKey();
  const rows = await db.select().from(llmUsageDaily).where(eq(llmUsageDaily.day, day)).limit(1);
  if (!rows[0]) {
    await db.insert(llmUsageDaily).values({ day, callCount: count });
    return;
  }
  await db
    .update(llmUsageDaily)
    .set({ callCount: rows[0].callCount + count })
    .where(eq(llmUsageDaily.id, rows[0].id));
}
