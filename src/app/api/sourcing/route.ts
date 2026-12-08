import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { qualifyAllNew } from "@/lib/ai/qualify";
import { generateEmailsForQualified } from "@/lib/ai/emails";
import { runSourcing } from "@/lib/sourcing/collect";

export async function POST(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const body = await request.json().catch(() => ({}));
  const sourcing = await runSourcing({ enrich: body.enrich !== false });
  const qualified = body.qualify === false ? [] : await qualifyAllNew();
  const drafts =
    body.draft === false ? [] : await generateEmailsForQualified();

  return NextResponse.json({
    sourcing,
    qualified: qualified.length,
    drafts: drafts.filter((d) => !d.skipped).length,
  });
}
