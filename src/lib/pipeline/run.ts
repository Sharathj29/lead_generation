import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { leads } from "@/lib/db/schema";
import { runDiscoveryAgent } from "@/lib/pipeline/discovery";
import { runResearchAgent } from "@/lib/pipeline/research";
import { runDecisionMakerAgent } from "@/lib/pipeline/decision-makers";
import { runQualificationAgent } from "@/lib/pipeline/qualify";
import { runOutreachAgent } from "@/lib/pipeline/outreach";
import { runApprovalFollowupAgent } from "@/lib/pipeline/approval";
import { PIPELINE_STAGES, type PipelineStage } from "@/lib/pipeline/types";

export async function getPipelineCounts() {
  const rows = await db
    .select({
      stage: leads.pipelineStage,
      count: sql<number>`count(*)`,
    })
    .from(leads)
    .groupBy(leads.pipelineStage);

  const counts: Record<string, number> = Object.fromEntries(
    PIPELINE_STAGES.map((s) => [s, 0])
  );
  for (const row of rows) {
    counts[row.stage] = Number(row.count) || 0;
  }
  return counts;
}

export async function runPipelineStage(stage: PipelineStage, opts?: { leadId?: number }) {
  switch (stage) {
    case "discovery":
      return runDiscoveryAgent();
    case "research":
      return runResearchAgent(opts);
    case "decision_makers":
      return runDecisionMakerAgent(opts);
    case "qualification":
      return runQualificationAgent(opts);
    case "outreach":
      return runOutreachAgent(opts);
    case "approval":
      return runApprovalFollowupAgent();
    default:
      throw new Error(`Unknown stage: ${stage}`);
  }
}

export async function runFullPipeline() {
  const discovery = await runDiscoveryAgent();
  const research = await runResearchAgent();
  const decisionMakers = await runDecisionMakerAgent();
  const qualification = await runQualificationAgent();
  const outreach = await runOutreachAgent();
  const approval = await runApprovalFollowupAgent();
  return {
    discovery,
    research,
    decisionMakers,
    qualification,
    outreach,
    approval,
    counts: await getPipelineCounts(),
  };
}
