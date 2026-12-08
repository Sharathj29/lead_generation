import { NextResponse } from "next/server";
import { requireCronAuth } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { runFullPipeline, runPipelineStage } from "@/lib/pipeline/run";
import { PIPELINE_STAGES, type PipelineStage } from "@/lib/pipeline/types";

/** Scheduler endpoint — requires CRON_SECRET (fail closed). */
export async function POST(request: Request) {
  const denied = requireCronAuth(request);
  if (denied) return denied;

  await bootstrap();
  const body = await request.json().catch(() => ({}));
  if (body.stage && PIPELINE_STAGES.includes(body.stage)) {
    const result = await runPipelineStage(body.stage as PipelineStage);
    return NextResponse.json({ ok: true, result });
  }
  const result = await runFullPipeline();
  return NextResponse.json({ ok: true, result });
}
