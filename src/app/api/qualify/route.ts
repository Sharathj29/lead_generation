import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { qualifyAllNew, qualifyLead } from "@/lib/ai/qualify";

export async function POST(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const body = await request.json().catch(() => ({}));
  if (body.leadId) {
    const result = await qualifyLead(Number(body.leadId));
    return NextResponse.json({ result });
  }
  const results = await qualifyAllNew();
  return NextResponse.json({ results, count: results.length });
}
