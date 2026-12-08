import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { leadsToCsv, listLeads } from "@/lib/leads/queries";

export async function GET(request: Request) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const { searchParams } = new URL(request.url);
  const rows = await listLeads({
    q: searchParams.get("q") || undefined,
    status: searchParams.get("status") || undefined,
    source: searchParams.get("source") || undefined,
  });
  const csv = leadsToCsv(rows);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="signalreach-leads.csv"`,
    },
  });
}
