"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Settings = {
  keywords: string[];
  locations: string[];
  recencyDays: number;
  dailySendCap: number;
  followUpDays: number[];
  demoMode: boolean;
  llmProvider: "gemini" | "openai";
  serviceProfile: {
    companyName: string;
    services: string[];
    caseStudies: string[];
    tone: string;
    signature: string;
    valueProp: string;
  };
};

type ApiKey = {
  name: string;
  envVar: string;
  configured: boolean;
  description: string;
  docsUrl: string;
};

export function SettingsClient({
  initial,
  apiKeys,
}: {
  initial: Settings;
  apiKeys: ApiKey[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);

  function updateProfile<K extends keyof Settings["serviceProfile"]>(
    key: K,
    value: Settings["serviceProfile"][K]
  ) {
    setForm((prev) => ({
      ...prev,
      serviceProfile: { ...prev.serviceProfile, [key]: value },
    }));
  }

  function save() {
    setMessage(null);
    startTransition(async () => {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        setMessage("Save failed");
        return;
      }
      setMessage("Settings saved");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-slate-900">Settings</h1>
          <p className="mt-2 text-sm text-slate-600">
            Keywords, locations, service profile, send limits, and API key status. Secrets stay in
            environment variables — never in the database.
          </p>
        </div>
        <Button disabled={pending} onClick={save}>
          Save settings
        </Button>
      </div>

      {message ? (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {message}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Lead sourcing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">Keywords (comma-separated)</span>
              <Input
                value={form.keywords.join(", ")}
                onChange={(e) =>
                  setForm({
                    ...form,
                    keywords: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">Locations / countries</span>
              <Input
                value={form.locations.join(", ")}
                onChange={(e) =>
                  setForm({
                    ...form,
                    locations: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">Recency (days)</span>
              <Input
                type="number"
                value={form.recencyDays}
                onChange={(e) => setForm({ ...form, recencyDays: Number(e.target.value) || 14 })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.demoMode}
                onChange={(e) => setForm({ ...form, demoMode: e.target.checked })}
              />
              Demo mode (skip external API calls; use sample/demo responses)
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Campaign & AI</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">Daily send cap</span>
              <Input
                type="number"
                value={form.dailySendCap}
                onChange={(e) => setForm({ ...form, dailySendCap: Number(e.target.value) || 25 })}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">Follow-up days (e.g. 3, 7)</span>
              <Input
                value={form.followUpDays.join(", ")}
                onChange={(e) =>
                  setForm({
                    ...form,
                    followUpDays: e.target.value
                      .split(",")
                      .map((s) => Number(s.trim()))
                      .filter((n) => Number.isFinite(n) && n > 0),
                  })
                }
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">LLM provider</span>
              <select
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                value={form.llmProvider}
                onChange={(e) =>
                  setForm({
                    ...form,
                    llmProvider: e.target.value === "openai" ? "openai" : "gemini",
                  })
                }
              >
                <option value="gemini">Google Gemini Flash (default)</option>
                <option value="openai">OpenAI</option>
              </select>
            </label>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Client service profile</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block text-slate-600">Company name</span>
            <Input
              value={form.serviceProfile.companyName}
              onChange={(e) => updateProfile("companyName", e.target.value)}
            />
          </label>
          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block text-slate-600">Value proposition</span>
            <Textarea
              value={form.serviceProfile.valueProp}
              onChange={(e) => updateProfile("valueProp", e.target.value)}
            />
          </label>
          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block text-slate-600">Services (one per line)</span>
            <Textarea
              value={form.serviceProfile.services.join("\n")}
              onChange={(e) =>
                updateProfile(
                  "services",
                  e.target.value
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean)
                )
              }
            />
          </label>
          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block text-slate-600">Case studies (one per line)</span>
            <Textarea
              value={form.serviceProfile.caseStudies.join("\n")}
              onChange={(e) =>
                updateProfile(
                  "caseStudies",
                  e.target.value
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean)
                )
              }
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Tone</span>
            <Input
              value={form.serviceProfile.tone}
              onChange={(e) => updateProfile("tone", e.target.value)}
            />
          </label>
          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block text-slate-600">Signature</span>
            <Textarea
              value={form.serviceProfile.signature}
              onChange={(e) => updateProfile("signature", e.target.value)}
            />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>API keys status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {apiKeys.map((key) => (
            <div
              key={key.envVar}
              className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-medium text-slate-900">{key.name}</div>
                <div className="text-sm text-slate-600">{key.description}</div>
                <div className="mt-1 font-mono text-xs text-slate-500">{key.envVar}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={key.configured ? "success" : "warning"}>
                  {key.configured ? "Configured" : "Missing — demo fallback"}
                </Badge>
                <a
                  href={key.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-teal-800 hover:underline"
                >
                  Docs
                </a>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
