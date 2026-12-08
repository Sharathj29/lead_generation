import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import {
  getPipelineCounts,
  runFullPipeline,
  runPipelineStage,
} from "@/lib/pipeline/run";
import { PIPELINE_STAGES, type PipelineStage } from "@/lib/pipeline/types";

export async function GET(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;
  return NextResponse.json({
    stages: PIPELINE_STAGES,
    counts: await getPipelineCounts(),
  });
}

export async function POST(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const body = await request.json().catch(() => ({}));
  if (body.full) {
    const result = await runFullPipeline();
    return NextResponse.json({ ok: true, result });
  }

  const stage = body.stage as PipelineStage;
  if (!PIPELINE_STAGES.includes(stage)) {
    return NextResponse.json({ error: "Invalid stage" }, { status: 400 });
  }

  const result = await runPipelineStage(stage, {
    leadId: body.leadId ? Number(body.leadId) : undefined,
  });
  return NextResponse.json({
    ok: true,
    result,
    counts: await getPipelineCounts(),
  });
}
