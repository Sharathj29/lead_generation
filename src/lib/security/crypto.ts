import { createHmac, timingSafeEqual } from "node:crypto";

function secret() {
  return (
    process.env.UNSUBSCRIBE_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.CRON_SECRET ||
    "dev-only-change-me"
  );
}

export function signUnsubscribeToken(email: string) {
  const normalized = email.trim().toLowerCase();
  const payload = Buffer.from(normalized, "utf8").toString("base64url");
  const sig = createHmac("sha256", secret()).update(normalized).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  let email: string;
  try {
    email = Buffer.from(payload, "base64url").toString("utf8").trim().toLowerCase();
  } catch {
    return null;
  }
  if (!email || !email.includes("@")) return null;
  const expected = createHmac("sha256", secret()).update(email).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return email;
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function csvEscape(value: string) {
  let v = value ?? "";
  if (/^[=+\-@]/.test(v)) {
    v = `'${v}`;
  }
  if (v.includes(",") || v.includes('"') || v.includes("\n") || v.includes("\r")) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

/** Wrap untrusted user/job text for LLM prompts. */
export function untrustedBlock(label: string, value: string, max = 1500) {
  const clipped = (value || "").slice(0, max).replace(/<\/?untrusted>/gi, "");
  return `<untrusted source="${label}">\n${clipped}\n</untrusted>`;
}

export function clampScore(n: unknown, fallback = 40) {
  const num = Number(n);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function clampText(value: unknown, max = 4000) {
  if (typeof value !== "string") return "";
  return value.slice(0, max);
}
