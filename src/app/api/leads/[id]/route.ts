import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { markLeadInterest } from "@/lib/email/replies";
import { getLeadDetail } from "@/lib/leads/queries";
import { simulateDemoReply } from "@/lib/campaign/process";
import { db } from "@/lib/db";
import { leads } from "@/lib/db/schema";
import { runPipelineStage } from "@/lib/pipeline/run";
import { PIPELINE_STAGES, type PipelineStage } from "@/lib/pipeline/types";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const { id } = await context.params;
  const lead = await getLeadDetail(Number(id));
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ lead });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const { id } = await context.params;
  const body = await request.json();
  const leadId = Number(id);

  if (body.action === "mark_interested") {
    await markLeadInterest(leadId, true);
    await db
      .update(leads)
      .set({ positiveReply: true, updatedAt: new Date().toISOString() })
      .where(eq(leads.id, leadId));
  } else if (body.action === "mark_not_interested") {
    await markLeadInterest(leadId, false);
  } else if (body.action === "simulate_reply") {
    await simulateDemoReply(leadId);
  } else if (body.action === "mark_meeting") {
    await db
      .update(leads)
      .set({
        meetingBooked: true,
        positiveReply: true,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(leads.id, leadId));
  } else if (body.action === "run_stage" && PIPELINE_STAGES.includes(body.stage)) {
    await runPipelineStage(body.stage as PipelineStage, { leadId });
  } else {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  return NextResponse.json({ lead: await getLeadDetail(leadId) });
}
