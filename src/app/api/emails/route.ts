import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { generateEmailsForLead, generateEmailsForQualified } from "@/lib/ai/emails";
import { approvalQueue } from "@/lib/leads/queries";

export async function GET(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;
  return NextResponse.json({ queue: await approvalQueue() });
}

export async function POST(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const body = await request.json().catch(() => ({}));
  if (body.leadId) {
    const result = await generateEmailsForLead(Number(body.leadId), Boolean(body.regenerate));
    return NextResponse.json({ result });
  }
  const results = await generateEmailsForQualified();
  return NextResponse.json({
    results,
    drafted: results.filter((r) => !r.skipped).length,
  });
}
