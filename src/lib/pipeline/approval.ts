import { runCampaignTick } from "@/lib/campaign/process";

/** Stage 6: process approved sends + IMAP replies (human approval happens in the UI). */
export async function runApprovalFollowupAgent() {
  const result = await runCampaignTick();
  return { agent: "approval", ...result };
}
