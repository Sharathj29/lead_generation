import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { emailEvents, emails, leads } from "@/lib/db/schema";
import { getPipelineCounts } from "@/lib/pipeline/run";
import { SEGMENT_LABELS, SEGMENTS } from "@/lib/pipeline/types";
import { csvEscape } from "@/lib/security/crypto";

export async function getReportingStats() {
  const funnel = await getPipelineCounts();
  const allLeads = await db.select().from(leads);
  const events = await db.select().from(emailEvents);
  const allEmails = await db.select().from(emails);

  const sent = events.filter((e) => e.type === "sent").length || allEmails.filter((e) => e.status === "sent").length;
  const replies = events.filter((e) => e.type === "reply").length;
  const meetings = allLeads.filter((l) => l.meetingBooked).length;
  const positive = allLeads.filter((l) => l.positiveReply || l.status === "interested").length;

  const bySegment: Record<string, number> = Object.fromEntries(SEGMENTS.map((s) => [s, 0]));
  for (const lead of allLeads) {
    let segs: string[] = [];
    try {
      segs = JSON.parse(lead.segments || "[]");
    } catch {
      segs = [];
    }
    if (!Array.isArray(segs) || !segs.length) segs = ["software_dev"];
    for (const s of segs) {
      bySegment[s] = (bySegment[s] || 0) + 1;
    }
  }

  const scoreBuckets = { "0-39": 0, "40-59": 0, "60-74": 0, "75-89": 0, "90-100": 0 };
  for (const lead of allLeads) {
    const s = lead.score;
    if (s == null) continue;
    if (s < 40) scoreBuckets["0-39"] += 1;
    else if (s < 60) scoreBuckets["40-59"] += 1;
    else if (s < 75) scoreBuckets["60-74"] += 1;
    else if (s < 90) scoreBuckets["75-89"] += 1;
    else scoreBuckets["90-100"] += 1;
  }

  return {
    funnel,
    bySegment,
    segmentLabels: SEGMENT_LABELS,
    sent,
    replies,
    replyRate: sent ? replies / sent : 0,
    meetings,
    positiveReplies: positive,
    scoreDistribution: scoreBuckets,
    totalLeads: allLeads.length,
  };
}

export async function reportingToCsv() {
  const stats = await getReportingStats();
  const lines = [
    ["metric", "value"].map(csvEscape).join(","),
    ["total_leads", String(stats.totalLeads)].join(","),
    ["sent", String(stats.sent)].join(","),
    ["replies", String(stats.replies)].join(","),
    ["reply_rate", String(stats.replyRate)].join(","),
    ["meetings", String(stats.meetings)].join(","),
    ["positive_replies", String(stats.positiveReplies)].join(","),
  ];
  for (const [stage, count] of Object.entries(stats.funnel)) {
    lines.push([`funnel_${stage}`, String(count)].map(csvEscape).join(","));
  }
  for (const [seg, count] of Object.entries(stats.bySegment)) {
    lines.push([`segment_${seg}`, String(count)].map(csvEscape).join(","));
  }
  for (const [bucket, count] of Object.entries(stats.scoreDistribution)) {
    lines.push([`score_${bucket}`, String(count)].map(csvEscape).join(","));
  }
  return lines.join("\n");
}

export async function leadsReportingRows() {
  return db.execute(sql`select id, status, pipeline_stage, segments, score, source from leads`);
}
