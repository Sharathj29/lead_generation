import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { leads, stageHistory } from "@/lib/db/schema";
import type { PipelineStage } from "@/lib/pipeline/types";

export async function recordStage(
  leadId: number,
  stage: PipelineStage | string,
  action = "entered",
  detail?: string
) {
  await db.insert(stageHistory).values({
    leadId,
    stage,
    action,
    detail: detail || null,
  });
}

export async function advanceLeadStage(
  leadId: number,
  stage: PipelineStage,
  detail?: string
) {
  await db
    .update(leads)
    .set({
      pipelineStage: stage,
      updatedAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
    })
    .where(eq(leads.id, leadId));
  await recordStage(leadId, stage, "entered", detail);
}

export async function getLeadStageHistory(leadId: number) {
  return db
    .select()
    .from(stageHistory)
    .where(eq(stageHistory.leadId, leadId))
    .orderBy(stageHistory.id);
}
