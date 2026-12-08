import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getCampaignStats } from "@/lib/campaign/process";
import { bootstrap } from "@/lib/db/bootstrap";

export async function GET(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;
  return NextResponse.json({ stats: await getCampaignStats() });
}
