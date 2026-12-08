"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPercent } from "@/lib/utils";
import { PIPELINE_STAGES, STAGE_LABELS } from "@/lib/pipeline/types";

type Stats = {
  funnel: Record<string, number>;
  bySegment: Record<string, number>;
  segmentLabels: Record<string, string>;
  sent: number;
  replies: number;
  replyRate: number;
  meetings: number;
  positiveReplies: number;
  scoreDistribution: Record<string, number>;
  totalLeads: number;
};

export function ReportingClient({ stats }: { stats: Stats }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-slate-900">Reporting</h1>
          <p className="mt-2 text-sm text-slate-600">
            Funnel by pipeline stage, segment mix, reply rate, meetings, and score distribution.
          </p>
        </div>
        <Button variant="outline" asChild>
          <a href="/api/reporting?format=csv">Export CSV</a>
        </Button>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Metric label="Total leads" value={String(stats.totalLeads)} />
        <Metric label="Sent" value={String(stats.sent)} />
        <Metric label="Reply rate" value={formatPercent(stats.replyRate)} />
        <Metric label="Positive replies" value={String(stats.positiveReplies)} />
        <Metric label="Meetings" value={String(stats.meetings)} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Funnel by stage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {PIPELINE_STAGES.map((stage) => (
              <div key={stage} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">{STAGE_LABELS[stage]}</span>
                <Badge variant="teal">{stats.funnel[stage] || 0}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>By segment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(stats.bySegment).map(([seg, count]) => (
              <div key={seg} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">
                  {stats.segmentLabels[seg] || seg}
                </span>
                <Badge variant="info">{count}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Score distribution</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-5">
            {Object.entries(stats.scoreDistribution).map(([bucket, count]) => (
              <div key={bucket} className="rounded-lg bg-slate-50 p-4 text-center">
                <div className="text-xs uppercase tracking-wide text-slate-500">{bucket}</div>
                <div className="mt-1 font-display text-2xl text-slate-900">{count}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="space-y-1 pt-5">
        <div className="text-xs uppercase tracking-[0.16em] text-slate-500">{label}</div>
        <div className="font-display text-3xl text-slate-900">{value}</div>
      </CardContent>
    </Card>
  );
}
