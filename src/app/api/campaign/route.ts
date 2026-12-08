import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { getCampaignStats, runCampaignTick } from "@/lib/campaign/process";

export async function GET(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;
  return NextResponse.json({ stats: await getCampaignStats() });
}

export async function POST(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const result = await runCampaignTick();
  return NextResponse.json({
    result,
    stats: await getCampaignStats(),
  });
}
