import { AppShell } from "@/components/layout/app-shell";
import { SettingsClient } from "@/components/settings/settings-client";
import { optionalUser } from "@/lib/auth";
import { getApiKeyStatuses } from "@/lib/config/env";
import { getSettings } from "@/lib/config/settings";
import { bootstrap } from "@/lib/db/bootstrap";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await bootstrap();
  const identity = await optionalUser();
  const settings = await getSettings();

  return (
    <AppShell
      demoMode={settings.demoMode}
      viewerName={identity.verified ? identity.name || identity.email : undefined}
    >
      <SettingsClient initial={settings} apiKeys={getApiKeyStatuses()} />
    </AppShell>
  );
}
