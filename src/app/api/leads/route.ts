import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { listLeads } from "@/lib/leads/queries";

export async function GET(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const { searchParams } = new URL(request.url);
  const rows = await listLeads({
    q: searchParams.get("q") || undefined,
    status: searchParams.get("status") || undefined,
    source: searchParams.get("source") || undefined,
    minScore: searchParams.get("minScore")
      ? Number(searchParams.get("minScore"))
      : undefined,
  });

  return NextResponse.json({ leads: rows });
}
