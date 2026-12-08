"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge, statusVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import { SEGMENT_LABELS, STAGE_LABELS } from "@/lib/pipeline/types";

type Detail = {
  id: number;
  status: string;
  score: number | null;
  scoreReasons: string[];
  source: string;
  isSample: boolean;
  pipelineStage: string;
  segments: string[];
  serviceCategories: string[];
  meetingBooked: boolean;
  positiveReply: boolean;
  company: {
    name: string;
    domain: string | null;
    website: string | null;
    isAgency: boolean;
    headcountRange: string | null;
    researchSummary: string | null;
    servicesOffered: string[];
    researchProfile: Record<string, unknown>;
  };
  postings: Array<{
    id: number;
    title: string;
    description: string | null;
    url: string | null;
    location: string | null;
    source: string;
    postedAt: string | null;
    keywordMatched: string | null;
    isSample: boolean;
  }>;
  contacts: Array<{
    id: number;
    name: string | null;
    title: string | null;
    email: string | null;
    phone: string | null;
    confidence: number | null;
    linkedinUrl: string | null;
    isPrimary: boolean;
    source: string;
    isSample: boolean;
  }>;
  emails: Array<{
    id: number;
    sequence: number;
    subject: string;
    body: string;
    status: string;
    scheduledFor: string | null;
    sentAt: string | null;
    linkedinConnectionNote: string | null;
    linkedinFollowup: string | null;
    linkedinMarkedSentAt: string | null;
    isSample: boolean;
  }>;
  events: Array<{ id: number; type: string; meta: string | null; createdAt: string }>;
  stageHistory: Array<{
    id: number;
    stage: string;
    action: string;
    detail: string | null;
    createdAt: string;
  }>;
};

export function LeadDetailClient({ lead }: { lead: Detail }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [drafts, setDrafts] = useState(
    Object.fromEntries(lead.emails.map((e) => [e.id, { subject: e.subject, body: e.body }]))
  );

  async function act(path: string, body?: object, okMsg = "Updated", method = "POST") {
    setMessage(null);
    startTransition(async () => {
      const res = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage(json.error || "Action failed");
        return;
      }
      setMessage(okMsg);
      router.refresh();
    });
  }

  function copyText(text: string, label: string) {
    navigator.clipboard.writeText(text).then(() => setMessage(`${label} copied`));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/" className="text-sm text-teal-800 hover:underline">
            ← Back to leads
          </Link>
          <h1 className="mt-2 font-display text-3xl text-slate-900">{lead.company.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <Badge variant={statusVariant(lead.status)}>{lead.status.replaceAll("_", " ")}</Badge>
            <Badge variant="teal">
              {STAGE_LABELS[lead.pipelineStage as keyof typeof STAGE_LABELS] || lead.pipelineStage}
            </Badge>
            <span>Score {lead.score ?? "—"}</span>
            <span className="capitalize">{lead.source}</span>
            {lead.company.domain ? <span>{lead.company.domain}</span> : null}
            {lead.isSample ? <Badge variant="sample">Sample data</Badge> : null}
            {lead.company.isAgency ? <Badge variant="danger">Agency / recruiter</Badge> : null}
            {lead.meetingBooked ? <Badge variant="success">Meeting booked</Badge> : null}
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {lead.segments.map((s) => (
              <Badge key={s} variant="info">
                {SEGMENT_LABELS[s as keyof typeof SEGMENT_LABELS] || s}
              </Badge>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={pending}
            onClick={() =>
              act(`/api/leads/${lead.id}`, { action: "run_stage", stage: lead.pipelineStage }, "Stage ran", "PATCH")
            }
          >
            Run current stage
          </Button>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() =>
              act(`/api/leads/${lead.id}`, { action: "mark_interested" }, "Marked interested", "PATCH")
            }
          >
            Interested
          </Button>
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() =>
              act(`/api/leads/${lead.id}`, { action: "mark_meeting" }, "Meeting marked", "PATCH")
            }
          >
            Mark meeting
          </Button>
          <Button
            variant="ghost"
            disabled={pending}
            onClick={() =>
              act(`/api/leads/${lead.id}`, { action: "simulate_reply" }, "Demo reply recorded", "PATCH")
            }
          >
            Simulate reply
          </Button>
        </div>
      </div>

      {message ? (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {message}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Triggering postings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {lead.postings.map((p) => (
              <div key={p.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium text-slate-900">{p.title}</h3>
                  {p.isSample ? <Badge variant="sample">Sample</Badge> : null}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {p.source} · {p.location || "—"} · {formatDate(p.postedAt)}
                  {p.keywordMatched ? ` · matched “${p.keywordMatched}”` : ""}
                </div>
                <p className="mt-2 line-clamp-4 text-sm text-slate-600">{p.description}</p>
                {p.url && /^https?:\/\//i.test(p.url) ? (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-2 inline-block text-sm text-teal-800 hover:underline"
                  >
                    Open posting
                  </a>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Company research</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-700">
              <div>
                <span className="text-slate-500">Headcount:</span>{" "}
                {lead.company.headcountRange || "—"}
              </div>
              <div>
                <span className="text-slate-500">Services:</span>{" "}
                {lead.company.servicesOffered.join(", ") || "—"}
              </div>
              <p className="pt-1">{lead.company.researchSummary || "Not researched yet."}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Score reasons</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-slate-700">
                {lead.scoreReasons.map((reason) => (
                  <li key={reason} className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                    <span>{reason}</span>
                  </li>
                ))}
                {!lead.scoreReasons.length ? (
                  <li className="text-slate-500">Not scored yet.</li>
                ) : null}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Decision makers</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {lead.contacts.map((c) => (
                <div key={c.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                  <div className="font-medium text-slate-900">
                    {c.name || "Unknown"}
                    {c.isPrimary ? (
                      <Badge variant="teal" className="ml-2">
                        Primary
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-slate-600">{c.title || "—"}</div>
                  <div className="mt-1 text-slate-700">{c.email}</div>
                  {c.linkedinUrl && /^https?:\/\//i.test(c.linkedinUrl) ? (
                    <a
                      href={c.linkedinUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-xs text-teal-800 hover:underline"
                    >
                      LinkedIn
                    </a>
                  ) : null}
                  <div className="mt-1 text-xs text-slate-500">
                    Confidence {c.confidence ?? "—"}% · {c.source}
                  </div>
                </div>
              ))}
              {!lead.contacts.length ? (
                <p className="text-sm text-slate-500">No contacts yet.</p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Stage history</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {lead.stageHistory.map((h) => (
            <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <span className="font-medium text-slate-900">
                  {STAGE_LABELS[h.stage as keyof typeof STAGE_LABELS] || h.stage}
                </span>
                <span className="text-slate-500"> · {h.action}</span>
                {h.detail ? <span className="text-slate-500"> — {h.detail}</span> : null}
              </div>
              <span className="text-slate-500">{formatDate(h.createdAt)}</span>
            </div>
          ))}
          {!lead.stageHistory.length ? (
            <p className="text-sm text-slate-500">No stage events yet.</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Email + LinkedIn drafts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {lead.emails.map((email) => (
            <div key={email.id} className="rounded-lg border border-slate-200 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="teal">Sequence {email.sequence}</Badge>
                  <Badge variant={statusVariant(email.status)}>
                    {email.status.replaceAll("_", " ")}
                  </Badge>
                </div>
                <div className="text-xs text-slate-500">
                  {email.sentAt
                    ? `Sent ${formatDate(email.sentAt)}`
                    : email.scheduledFor
                      ? `Scheduled ${formatDate(email.scheduledFor)}`
                      : "Draft"}
                </div>
              </div>
              <Input
                className="mb-2"
                value={drafts[email.id]?.subject ?? email.subject}
                disabled={email.status === "sent"}
                onChange={(e) =>
                  setDrafts((prev) => ({
                    ...prev,
                    [email.id]: {
                      ...prev[email.id],
                      subject: e.target.value,
                      body: prev[email.id]?.body ?? email.body,
                    },
                  }))
                }
              />
              <Textarea
                className="min-h-[140px]"
                value={drafts[email.id]?.body ?? email.body}
                disabled={email.status === "sent"}
                onChange={(e) =>
                  setDrafts((prev) => ({
                    ...prev,
                    [email.id]: {
                      subject: prev[email.id]?.subject ?? email.subject,
                      body: e.target.value,
                    },
                  }))
                }
              />

              {email.sequence === 1 && (email.linkedinConnectionNote || email.linkedinFollowup) ? (
                <div className="mt-4 space-y-3 rounded-lg bg-slate-50 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    LinkedIn drafts only — never auto-sent
                  </div>
                  {email.linkedinConnectionNote ? (
                    <div>
                      <div className="mb-1 text-sm font-medium text-slate-800">
                        Connection note ({email.linkedinConnectionNote.length}/300)
                      </div>
                      <p className="text-sm text-slate-700">{email.linkedinConnectionNote}</p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2"
                        onClick={() =>
                          copyText(email.linkedinConnectionNote || "", "Connection note")
                        }
                      >
                        Copy
                      </Button>
                    </div>
                  ) : null}
                  {email.linkedinFollowup ? (
                    <div>
                      <div className="mb-1 text-sm font-medium text-slate-800">Follow-up message</div>
                      <p className="text-sm text-slate-700">{email.linkedinFollowup}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            copyText(email.linkedinFollowup || "", "LinkedIn follow-up")
                          }
                        >
                          Copy
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={pending || Boolean(email.linkedinMarkedSentAt)}
                          onClick={() =>
                            act(
                              `/api/emails/${email.id}`,
                              { action: "mark_linkedin_sent" },
                              "LinkedIn marked sent manually",
                              "PATCH"
                            )
                          }
                        >
                          {email.linkedinMarkedSentAt
                            ? `Marked ${formatDate(email.linkedinMarkedSentAt)}`
                            : "Mark as sent manually"}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {email.status === "draft" || email.status === "approved" ? (
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={pending}
                    onClick={() =>
                      act(
                        `/api/emails/${email.id}`,
                        {
                          subject: drafts[email.id]?.subject,
                          body: drafts[email.id]?.body,
                        },
                        "Draft saved",
                        "PATCH"
                      )
                    }
                  >
                    Save edits
                  </Button>
                  {email.status === "draft" ? (
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() =>
                        act(`/api/emails/${email.id}`, { action: "approve" }, "Approved", "PATCH")
                      }
                    >
                      Approve email
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ))}
          {!lead.emails.length ? (
            <p className="text-sm text-slate-500">
              No drafts yet. Advance this lead to the outreach stage.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
