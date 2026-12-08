import { hasGeminiKey, hasOpenAIKey } from "@/lib/config/env";
import { canCallLlm, recordLlmCall } from "@/lib/ai/usage";

export type LlmProviderName = "gemini" | "openai" | "demo";

export type LlmMessage = {
  role: "system" | "user";
  content: string;
};

export async function completeJson<T>(opts: {
  provider: LlmProviderName | "gemini" | "openai";
  messages: LlmMessage[];
  demoFallback: T;
}): Promise<{ data: T; provider: LlmProviderName; usedLive: boolean }> {
  const preferred = opts.provider === "openai" ? "openai" : "gemini";
  const allowed = await canCallLlm();

  if (allowed && preferred === "gemini" && hasGeminiKey()) {
    try {
      const data = await callGemini(opts.messages);
      await recordLlmCall();
      return { data: data as T, provider: "gemini", usedLive: true };
    } catch (err) {
      console.error("Gemini failed, falling back", err);
    }
  }

  if (allowed && (preferred === "openai" || preferred === "gemini") && hasOpenAIKey()) {
    try {
      const data = await callOpenAI(opts.messages);
      await recordLlmCall();
      return { data: data as T, provider: "openai", usedLive: true };
    } catch (err) {
      console.error("OpenAI failed, falling back", err);
    }
  }

  return { data: opts.demoFallback, provider: "demo", usedLive: false };
}

async function callGemini(messages: LlmMessage[]) {
  const system = messages.find((m) => m.role === "system")?.content ?? "";
  const user = messages.filter((m) => m.role === "user").map((m) => m.content).join("\n\n");
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: `${system}\n\n${user}` }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.4,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}: ${await res.text()}`);
  }

  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty Gemini response");
  return JSON.parse(text);
}

async function callOpenAI(messages: LlmMessage[]) {
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages,
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI HTTP ${res.status}: ${await res.text()}`);
  }

  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty OpenAI response");
  return JSON.parse(text);
}
