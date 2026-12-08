import { NextResponse } from "next/server";
import { requireCronAuth } from "@/lib/auth";
import { generateEmailsForQualified } from "@/lib/ai/emails";
import { qualifyAllNew } from "@/lib/ai/qualify";
import { bootstrap } from "@/lib/db/bootstrap";
import { runSourcing } from "@/lib/sourcing/collect";

export async function POST(request: Request) {
  const denied = requireCronAuth(request);
  if (denied) return denied;

  await bootstrap();
  const sourcing = await runSourcing({ enrich: true });
  const qualified = await qualifyAllNew();
  const drafts = await generateEmailsForQualified();

  return NextResponse.json({
    ok: true,
    sourcing,
    qualified: qualified.length,
    drafts: drafts.filter((d) => !d.skipped).length,
  });
}
