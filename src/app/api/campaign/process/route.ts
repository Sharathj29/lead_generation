import { NextResponse } from "next/server";
import { requireCronAuth } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { runCampaignTick } from "@/lib/campaign/process";

export async function POST(request: Request) {
  const denied = requireCronAuth(request);
  if (denied) return denied;

  await bootstrap();
  const result = await runCampaignTick();
  return NextResponse.json({ ok: true, result });
}
