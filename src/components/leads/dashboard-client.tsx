"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge, statusVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDate, formatPercent } from "@/lib/utils";
import { PIPELINE_STAGES, SEGMENT_LABELS, STAGE_LABELS } from "@/lib/pipeline/types";

type LeadRow = {
  id: number;
  status: string;
  score: number | null;
  source: string;
  isSample: boolean;
  postingCount: number;
  pipelineStage: string;
  segments: string[];
  lastActivityAt: string | null;
  company: {
    name: string;
    domain: string | null;
    isAgency: boolean;
  };
};

type Stats = {
  sent: number;
  replies: number;
  replyRate: number;
  approvalQueue: number;
  sentToday: number;
  dailyCap: number;
  byStatus: Record<string, number>;
};

export function DashboardClient({
  initialLeads,
  stats,
  demoMode,
}: {
  initialLeads: LeadRow[];
  stats: Stats;
  demoMode: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [stage, setStage] = useState("");
  const [segment, setSegment] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return initialLeads.filter((lead) => {
      if (status && lead.status !== status) return false;
      if (source && lead.source !== source) return false;
      if (stage && lead.pipelineStage !== stage) return false;
      if (segment && !lead.segments.includes(segment)) return false;
      if (q) {
        const hay = `${lead.company.name} ${lead.company.domain} ${lead.source}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });
  }, [initialLeads, q, source, status, stage, segment]);

  async function runAction(path: string, label: string, body?: object) {
    setMessage(null);
    startTransition(async () => {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(json.error || `${label} failed`);
        return;
      }
      setMessage(`${label} complete`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl text-slate-900 sm:text-4xl">Lead desk</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Leads for QA/automation, SDLC/DevOps, and software development.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => runAction("/api/campaign", "Campaign tick")}
          >
            Process campaign
          </Button>
          <Button variant="outline" asChild>
            <a href={`/api/leads/export`}>Export CSV</a>
          </Button>
        </div>
      </section>

      {message ? (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {message}
          {demoMode ? " (demo mode — external APIs skipped)" : ""}
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Leads" value={String(initialLeads.length)} hint="In pipeline" />
        <StatCard label="Sent" value={String(stats.sent)} hint={`${stats.sentToday}/${stats.dailyCap} today`} />
        <StatCard
          label="Replies"
          value={String(stats.replies)}
          hint={formatPercent(stats.replyRate) + " reply rate"}
        />
        <StatCard label="Approval queue" value={String(stats.approvalQueue)} hint="Drafts waiting" />
      </section>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>All leads</CardTitle>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Input
              placeholder="Search company or domain"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="sm:w-48"
            />
            <select
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              <option value="">All stages</option>
              {PIPELINE_STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
            >
              <option value="">All segments</option>
              {Object.entries(SEGMENT_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {[
                "new",
                "qualified",
                "drafted",
                "approved",
                "sent",
                "replied",
                "interested",
                "not_interested",
                "unsubscribed",
              ].map((s) => (
                <option key={s} value={s}>
                  {s.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="">All sources</option>
              <option value="jsearch">JSearch</option>
              <option value="freelancer">Freelancer</option>
              <option value="inbound">Inbound</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="min-w-full text-left text-sm">
            <thead className="border-y border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Company</th>
                <th className="px-5 py-3 font-medium">Stage</th>
                <th className="px-5 py-3 font-medium">Segment</th>
                <th className="px-5 py-3 font-medium">Score</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Source</th>
                <th className="px-5 py-3 font-medium">Activity</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((lead) => (
                <tr key={lead.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                  <td className="px-5 py-3">
                    <Link
                      href={`/leads/${lead.id}`}
                      className="font-medium text-slate-900 hover:text-teal-800"
                    >
                      {lead.company.name}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{lead.company.domain}</span>
                      {lead.isSample ? <Badge variant="sample">Sample data</Badge> : null}
                      {lead.company.isAgency ? <Badge variant="danger">Agency</Badge> : null}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-700">
                    {STAGE_LABELS[lead.pipelineStage as keyof typeof STAGE_LABELS] ||
                      lead.pipelineStage}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-1">
                      {lead.segments.map((s) => (
                        <Badge key={s} variant="teal">
                          {SEGMENT_LABELS[s as keyof typeof SEGMENT_LABELS] || s}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <ScorePill score={lead.score} />
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={statusVariant(lead.status)}>
                      {lead.status.replaceAll("_", " ")}
                    </Badge>
                  </td>
                  <td className="px-5 py-3 capitalize text-slate-600">{lead.source}</td>
                  <td className="px-5 py-3 text-slate-600">{formatDate(lead.lastActivityAt)}</td>
                </tr>
              ))}
              {!filtered.length ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    No leads match these filters. Run discovery or submit the inbound form.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardContent className="space-y-1 pt-5">
        <div className="text-xs uppercase tracking-[0.16em] text-slate-500">{label}</div>
        <div className="font-display text-3xl text-slate-900">{value}</div>
        <div className="text-xs text-slate-500">{hint}</div>
      </CardContent>
    </Card>
  );
}

function ScorePill({ score }: { score: number | null }) {
  if (score == null) return <span className="text-slate-400">—</span>;
  const tone =
    score >= 75
      ? "bg-emerald-100 text-emerald-800"
      : score >= 50
        ? "bg-amber-100 text-amber-900"
        : "bg-slate-100 text-slate-700";
  return (
    <span className={`inline-flex min-w-10 justify-center rounded-md px-2 py-1 text-xs font-semibold ${tone}`}>
      {score}
    </span>
  );
}
