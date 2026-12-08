import { eq } from "drizzle-orm";
import { shouldUseLiveIntegrations } from "@/lib/config/env";
import { getSettings } from "@/lib/config/settings";
import { db } from "@/lib/db";
import { leads, postings } from "@/lib/db/schema";
import { runSourcing } from "@/lib/sourcing/collect";
import { detectSegments, SEGMENT_KEYWORDS, type Segment } from "@/lib/pipeline/types";
import { advanceLeadStage, recordStage } from "@/lib/pipeline/history";

export async function runDiscoveryAgent() {
  const settings = await getSettings();
  // Ensure keywords cover all three segments
  const segmentKeywords = Object.values(SEGMENT_KEYWORDS).flat();
  const mergedKeywords = Array.from(new Set([...settings.keywords, ...segmentKeywords]));

  // Temporarily use merged keywords by updating settings for this run only via local override:
  // runSourcing reads settings; patch in-memory by writing then restoring is heavy —
  // instead pass through collect which already uses settings.keywords. Update settings keywords
  // if they are the defaults-short set.
  if (settings.keywords.length < 8) {
    const { updateSettings } = await import("@/lib/config/settings");
    await updateSettings({ keywords: mergedKeywords });
  }

  const live = shouldUseLiveIntegrations(settings.demoMode);
  const sourcing = await runSourcing({ enrich: false });

  // Tag segments on all discovery-stage / new leads from their postings
  const allLeads = await db.select().from(leads);
  let tagged = 0;
  for (const lead of allLeads) {
    const leadPosts = await db.select().from(postings).where(eq(postings.leadId, lead.id));
    const blob = leadPosts.map((p) => `${p.title} ${p.description || ""} ${p.keywordMatched || ""}`).join(" ");
    const segments = detectSegments(blob) as Segment[];
    const existing = safeJsonArray(lead.segments);
    const merged = Array.from(new Set([...existing, ...segments]));
    await db
      .update(leads)
      .set({
        segments: JSON.stringify(merged),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(leads.id, lead.id));

    if ((lead.pipelineStage || "discovery") === "discovery") {
      await recordStage(lead.id, "discovery", "tagged", `segments=${merged.join(",")}`);
      if (leadPosts.length) {
        await advanceLeadStage(lead.id, "research", "Discovery complete");
      }
    }
    tagged += 1;
  }

  return {
    agent: "discovery",
    demoMode: !live,
    sourcing,
    tagged,
  };
}

function safeJsonArray(raw: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
