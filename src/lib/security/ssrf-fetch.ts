import dns from "node:dns/promises";
import net from "node:net";
import { safeHttpUrl } from "@/lib/security/crypto";

const MAX_BYTES = Number(process.env.RESEARCH_FETCH_MAX_BYTES || 500_000);
const TIMEOUT_MS = Number(process.env.RESEARCH_FETCH_TIMEOUT_MS || 8000);

function isPrivateIp(ip: string) {
  if (net.isIP(ip) === 4) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true; // CGNAT
    return false;
  }
  if (net.isIP(ip) === 6) {
    const normalized = ip.toLowerCase();
    if (normalized === "::1") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA
    if (normalized.startsWith("fe80")) return true;
    if (normalized.startsWith("::ffff:")) {
      return isPrivateIp(normalized.slice(7));
    }
    return false;
  }
  return true;
}

async function assertPublicHostname(hostname: string) {
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Blocked hostname");
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error("Blocked IP");
    return;
  }
  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!records.length) throw new Error("DNS lookup failed");
  for (const rec of records) {
    if (isPrivateIp(rec.address)) throw new Error("Blocked private DNS target");
  }
}

export async function safeFetchText(url: string): Promise<{ url: string; text: string } | null> {
  const safe = safeHttpUrl(url);
  if (!safe) return null;

  let parsed: URL;
  try {
    parsed = new URL(safe);
  } catch {
    return null;
  }

  try {
    await assertPublicHostname(parsed.hostname);
  } catch {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(safe, {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      headers: {
        "User-Agent": "SignalReachResearchBot/1.0",
        Accept: "text/html,text/plain;q=0.9,*/*;q=0.1",
      },
    });

    // Follow one same-host redirect only after re-validating
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get("location");
      if (!loc) return null;
      const next = new URL(loc, safe);
      if (next.hostname !== parsed.hostname) return null;
      return safeFetchText(next.toString());
    }

    if (!res.ok) return null;
    const ctype = res.headers.get("content-type") || "";
    if (!/text\/html|text\/plain|application\/xhtml/i.test(ctype) && ctype) {
      // still allow empty content-type pages
      if (ctype && !ctype.includes("text") && !ctype.includes("html")) return null;
    }

    const reader = res.body?.getReader();
    if (!reader) {
      const text = (await res.text()).slice(0, MAX_BYTES);
      return { url: safe, text: stripHtml(text) };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        chunks.push(value.slice(0, Math.max(0, MAX_BYTES - (total - value.byteLength))));
        break;
      }
      chunks.push(value);
    }
    const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    return { url: safe, text: stripHtml(buf.toString("utf8")) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 12_000);
}

export async function fetchCompanyPages(website: string) {
  const base = safeHttpUrl(website);
  if (!base) return [] as Array<{ path: string; text: string; url: string }>;
  const root = new URL(base);
  const paths = ["/", "/about", "/about-us", "/services", "/company"];
  const out: Array<{ path: string; text: string; url: string }> = [];
  for (const path of paths) {
    const url = new URL(path, root).toString();
    const page = await safeFetchText(url);
    if (page?.text) out.push({ path, text: page.text, url: page.url });
    if (out.length >= 3) break;
  }
  return out;
}
