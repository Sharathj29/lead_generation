import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { LeadDetailClient } from "@/components/leads/lead-detail-client";
import { optionalUser } from "@/lib/auth";
import { getSettings } from "@/lib/config/settings";
import { bootstrap } from "@/lib/db/bootstrap";
import { getLeadDetail } from "@/lib/leads/queries";

export const dynamic = "force-dynamic";

export default async function LeadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await bootstrap();
  const { id } = await params;
  const lead = await getLeadDetail(Number(id));
  if (!lead) notFound();

  const identity = await optionalUser();
  const settings = await getSettings();

  return (
    <AppShell
      demoMode={settings.demoMode}
      viewerName={identity.verified ? identity.name || identity.email : undefined}
    >
      <LeadDetailClient lead={lead} />
    </AppShell>
  );
}
