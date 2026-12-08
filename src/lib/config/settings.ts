import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import {
  DEFAULT_KEYWORDS,
  DEFAULT_LOCATIONS,
  DEFAULT_SERVICE_PROFILE,
} from "@/lib/config/env";

export type ServiceProfile = typeof DEFAULT_SERVICE_PROFILE;

export type AppSettings = {
  id: number;
  keywords: string[];
  locations: string[];
  recencyDays: number;
  serviceProfile: ServiceProfile;
  dailySendCap: number;
  followUpDays: number[];
  demoMode: boolean;
  llmProvider: "gemini" | "openai";
  updatedAt: string;
};

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  const row = rows[0];
  if (!row) {
    return {
      id: 1,
      keywords: DEFAULT_KEYWORDS,
      locations: DEFAULT_LOCATIONS,
      recencyDays: 14,
      serviceProfile: DEFAULT_SERVICE_PROFILE,
      dailySendCap: 25,
      followUpDays: [3, 7],
      demoMode: true,
      llmProvider: "gemini",
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    id: row.id,
    keywords: parseJson(row.keywords, DEFAULT_KEYWORDS),
    locations: parseJson(row.locations, DEFAULT_LOCATIONS),
    recencyDays: row.recencyDays,
    serviceProfile: parseJson(row.serviceProfile, DEFAULT_SERVICE_PROFILE),
    dailySendCap: row.dailySendCap,
    followUpDays: parseJson(row.followUpDays, [3, 7]),
    demoMode: row.demoMode,
    llmProvider: row.llmProvider === "openai" ? "openai" : "gemini",
    updatedAt: row.updatedAt,
  };
}

export async function updateSettings(patch: Partial<{
  keywords: string[];
  locations: string[];
  recencyDays: number;
  serviceProfile: ServiceProfile;
  dailySendCap: number;
  followUpDays: number[];
  demoMode: boolean;
  llmProvider: "gemini" | "openai";
}>) {
  const current = await getSettings();
  const next = {
    keywords: JSON.stringify(patch.keywords ?? current.keywords),
    locations: JSON.stringify(patch.locations ?? current.locations),
    recencyDays: patch.recencyDays ?? current.recencyDays,
    serviceProfile: JSON.stringify(patch.serviceProfile ?? current.serviceProfile),
    dailySendCap: patch.dailySendCap ?? current.dailySendCap,
    followUpDays: JSON.stringify(patch.followUpDays ?? current.followUpDays),
    demoMode: patch.demoMode ?? current.demoMode,
    llmProvider: patch.llmProvider ?? current.llmProvider,
    updatedAt: new Date().toISOString(),
  };

  await db.update(settings).set(next).where(eq(settings.id, 1));
  return getSettings();
}
