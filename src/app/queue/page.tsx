import { AppShell } from "@/components/layout/app-shell";
import { QueueClient } from "@/components/campaign/queue-client";
import { optionalUser } from "@/lib/auth";
import { getSettings } from "@/lib/config/settings";
import { bootstrap } from "@/lib/db/bootstrap";
import { approvalQueue } from "@/lib/leads/queries";

export const dynamic = "force-dynamic";

export default async function QueuePage() {
  await bootstrap();
  const identity = await optionalUser();
  const settings = await getSettings();
  const items = await approvalQueue();

  return (
    <AppShell
      demoMode={settings.demoMode}
      viewerName={identity.verified ? identity.name || identity.email : undefined}
    >
      <QueueClient items={items} />
    </AppShell>
  );
}
