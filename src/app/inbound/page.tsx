"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function InboundPage() {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const payload = {
      name: String(form.get("name") || ""),
      email: String(form.get("email") || ""),
      company: String(form.get("company") || ""),
      website: String(form.get("website") || ""),
      need: String(form.get("need") || ""),
      message: String(form.get("message") || ""),
      website_url: String(form.get("website_url") || ""),
    };
    const res = await fetch("/api/inbound", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setPending(false);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Could not submit. Please try again.");
      return;
    }
    setDone(true);
    e.currentTarget.reset();
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#ecfdf5_0%,_#f8fafc_50%,_#e2e8f0_100%)]">
      <div className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
        <div className="mb-8">
          <Link href="/" className="text-sm text-teal-800 hover:underline">
            ← SignalReach dashboard
          </Link>
          <h1 className="mt-4 font-display text-4xl text-slate-900">
            Tell us what you need help with
          </h1>
          <p className="mt-3 text-slate-600">
            Public inbound form for companies looking for test automation, QA/SDLC, or software
            development support. Submissions land in the same lead list as hiring-signal leads.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Project inquiry</CardTitle>
          </CardHeader>
          <CardContent>
            {done ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                Thanks — your inquiry was received. Our team will follow up shortly.
              </div>
            ) : (
              <form className="space-y-3" onSubmit={onSubmit}>
                <Input name="name" placeholder="Your name" required maxLength={120} />
                <Input name="email" type="email" placeholder="Work email" required maxLength={200} />
                <Input name="company" placeholder="Company name" required maxLength={200} />
                <Input name="website" placeholder="Website (optional)" maxLength={300} />
                {/* Honeypot — leave empty */}
                <input
                  type="text"
                  name="website_url"
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden
                />
                <Input
                  name="need"
                  placeholder="Need (e.g. Playwright migration, SDET pod)"
                  maxLength={200}
                />
                <Textarea
                  name="message"
                  placeholder="A few sentences about the project, timeline, and stack"
                  className="min-h-[120px]"
                  maxLength={2000}
                />
                {error ? <p className="text-sm text-rose-700">{error}</p> : null}
                <Button type="submit" disabled={pending} className="w-full sm:w-auto">
                  {pending ? "Submitting…" : "Submit inquiry"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
