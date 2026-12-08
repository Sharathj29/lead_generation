import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getApiKeyStatuses } from "@/lib/config/env";
import { getSettings, updateSettings } from "@/lib/config/settings";
import { bootstrap } from "@/lib/db/bootstrap";

export async function GET(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  return NextResponse.json({
    settings: await getSettings(),
    apiKeys: getApiKeyStatuses(),
  });
}

export async function PUT(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const body = await request.json();
  const settings = await updateSettings({
    keywords: body.keywords,
    locations: body.locations,
    recencyDays: body.recencyDays,
    serviceProfile: body.serviceProfile,
    dailySendCap: body.dailySendCap,
    followUpDays: body.followUpDays,
    demoMode: body.demoMode,
    llmProvider: body.llmProvider,
  });

  return NextResponse.json({
    settings,
    apiKeys: getApiKeyStatuses(),
  });
}
