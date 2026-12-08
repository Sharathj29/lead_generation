import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { getReportingStats, reportingToCsv } from "@/lib/pipeline/reporting";

export async function GET(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const { searchParams } = new URL(request.url);
  if (searchParams.get("format") === "csv") {
    const csv = await reportingToCsv();
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="signalreach-reporting.csv"',
      },
    });
  }

  return NextResponse.json({ stats: await getReportingStats() });
}
