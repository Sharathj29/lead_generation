"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type QueueItem = {
  id: number;
  sequence: number;
  subject: string;
  body: string;
  status: string;
  linkedinConnectionNote: string | null;
  linkedinFollowup: string | null;
  linkedinMarkedSentAt: string | null;
  leadId: number;
  leadScore: number | null;
  companyName: string;
  contactName: string | null;
  contactEmail: string | null;
  isSample: boolean;
};

export function QueueClient({ items }: { items: QueueItem[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [edits, setEdits] = useState(
    Object.fromEntries(items.map((i) => [i.id, { subject: i.subject, body: i.body }]))
  );
  const [message, setMessage] = useState<string | null>(null);

  async function approve(id: number) {
    setMessage(null);
    startTransition(async () => {
      // save first
      await fetch(`/api/emails/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(edits[id] || {}),
      });
      const res = await fetch(`/api/emails/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });
      if (!res.ok) {
        setMessage("Approve failed");
        return;
      }
      setMessage("Email approved");
      router.refresh();
    });
  }

  async function approveAll() {
    setMessage(null);
    startTransition(async () => {
      for (const item of items.filter((i) => i.sequence === 1)) {
        await fetch(`/api/emails/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "approve" }),
        });
      }
      setMessage("First-touch drafts approved");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-slate-900">Approval queue</h1>
          <p className="mt-2 text-sm text-slate-600">
            Review personalized pitches before they send. Approved mail goes out on the next campaign
            tick (SMTP or demo mock send).
          </p>
        </div>
        <Button disabled={pending || !items.length} onClick={approveAll}>
          Approve all first-touch
        </Button>
      </div>

      {message ? (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {message}
        </div>
      ) : null}

      <div className="space-y-4">
        {items.map((item) => (
          <Card key={item.id}>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>
                  <Link href={`/leads/${item.leadId}`} className="hover:text-teal-800">
                    {item.companyName}
                  </Link>
                </CardTitle>
                <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                  <span>Score {item.leadScore ?? "—"}</span>
                  <span>
                    {item.contactName || "Contact"} · {item.contactEmail || "no email"}
                  </span>
                  <Badge variant="teal">Seq {item.sequence}</Badge>
                  {item.isSample ? <Badge variant="sample">Sample data</Badge> : null}
                </div>
              </div>
              <Button size="sm" disabled={pending} onClick={() => approve(item.id)}>
                Approve
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              <Input
                value={edits[item.id]?.subject ?? item.subject}
                onChange={(e) =>
                  setEdits((prev) => ({
                    ...prev,
                    [item.id]: {
                      subject: e.target.value,
                      body: prev[item.id]?.body ?? item.body,
                    },
                  }))
                }
              />
              <Textarea
                className="min-h-[140px]"
                value={edits[item.id]?.body ?? item.body}
                onChange={(e) =>
                  setEdits((prev) => ({
                    ...prev,
                    [item.id]: {
                      subject: prev[item.id]?.subject ?? item.subject,
                      body: e.target.value,
                    },
                  }))
                }
              />
              {item.sequence === 1 && item.linkedinConnectionNote ? (
                <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
                  <div className="font-medium text-slate-800">LinkedIn connection note (manual)</div>
                  <p className="mt-1 text-slate-700">{item.linkedinConnectionNote}</p>
                  <button
                    type="button"
                    className="mt-2 text-teal-800 hover:underline"
                    onClick={() =>
                      navigator.clipboard.writeText(item.linkedinConnectionNote || "")
                    }
                  >
                    Copy note
                  </button>
                  {item.linkedinFollowup ? (
                    <>
                      <div className="mt-3 font-medium text-slate-800">LinkedIn follow-up</div>
                      <p className="mt-1 text-slate-700">{item.linkedinFollowup}</p>
                      <button
                        type="button"
                        className="mt-2 text-teal-800 hover:underline"
                        onClick={() =>
                          navigator.clipboard.writeText(item.linkedinFollowup || "")
                        }
                      >
                        Copy follow-up
                      </button>
                    </>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
        {!items.length ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-slate-500">
              Queue is empty. Run sourcing or open a qualified lead and generate emails.
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
