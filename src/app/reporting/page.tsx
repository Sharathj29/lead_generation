import { AppShell } from "@/components/layout/app-shell";
import { ReportingClient } from "@/components/campaign/reporting-client";
import { optionalUser } from "@/lib/auth";
import { getSettings } from "@/lib/config/settings";
import { bootstrap } from "@/lib/db/bootstrap";
import { getReportingStats } from "@/lib/pipeline/reporting";

export const dynamic = "force-dynamic";

export default async function ReportingPage() {
  await bootstrap();
  const identity = await optionalUser();
  const settings = await getSettings();
  const stats = await getReportingStats();

  return (
    <AppShell
      demoMode={settings.demoMode}
      viewerName={identity.verified ? identity.name || identity.email : undefined}
    >
      <ReportingClient stats={stats} />
    </AppShell>
  );
}
