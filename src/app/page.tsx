import { AppShell } from "@/components/layout/app-shell";
import { DashboardClient } from "@/components/leads/dashboard-client";
import { optionalUser } from "@/lib/auth";
import { getCampaignStats } from "@/lib/campaign/process";
import { getSettings } from "@/lib/config/settings";
import { bootstrap } from "@/lib/db/bootstrap";
import { listLeads } from "@/lib/leads/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await bootstrap();
  const identity = await optionalUser();
  const settings = await getSettings();
  const leads = await listLeads();
  const stats = await getCampaignStats();

  return (
    <AppShell
      demoMode={settings.demoMode}
      viewerName={identity.verified ? identity.name || identity.email : undefined}
    >
      <DashboardClient
        initialLeads={leads}
        stats={stats}
        demoMode={settings.demoMode}
      />
    </AppShell>
  );
}
