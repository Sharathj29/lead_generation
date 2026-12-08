import { NextResponse } from "next/server";
import { z } from "zod";
import { generateEmailsForLead } from "@/lib/ai/emails";
import { qualifyLead } from "@/lib/ai/qualify";
import { bootstrap } from "@/lib/db/bootstrap";
import { db } from "@/lib/db";
import { contacts, inboundLeads } from "@/lib/db/schema";
import { ingestInbound } from "@/lib/sourcing/collect";
import {
  checkInboundRateLimit,
  inboundLlmBudgetRemaining,
  isHoneypotFilled,
} from "@/lib/security/inbound";
import { safeHttpUrl } from "@/lib/security/crypto";

const schema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(200),
  company: z.string().min(2).max(200),
  website: z.string().max(300).optional(),
  message: z.string().max(2000).optional(),
  need: z.string().max(200).optional(),
  website_url: z.string().max(0).optional(), // honeypot
});

export async function POST(request: Request) {
  await bootstrap();

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  const rate = await checkInboundRateLimit(`ip:${ip}`);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many submissions. Try again later." }, { status: 429 });
  }

  const json = await request.json().catch(() => null);
  if (json && isHoneypotFilled(json.website_url || json.company_url || json.fax)) {
    // Pretend success to bots
    return NextResponse.json({ ok: true, message: "Thanks — your request was received." });
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid form", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const website = safeHttpUrl(data.website || null) || undefined;

  const emailRate = await checkInboundRateLimit(`email:${data.email.toLowerCase()}`);
  if (!emailRate.allowed) {
    return NextResponse.json({ error: "Too many submissions. Try again later." }, { status: 429 });
  }

  const llmLeft = await inboundLlmBudgetRemaining();

  const result = await ingestInbound({
    name: data.name,
    email: data.email,
    company: data.company,
    website,
    message: data.message,
    need: data.need,
  });

  await db.insert(inboundLeads).values({
    leadId: result.leadId,
    name: data.name,
    email: data.email,
    company: data.company,
    website: website || null,
    message: data.message || null,
    need: data.need || null,
  });

  await db.insert(contacts).values({
    leadId: result.leadId,
    companyId: result.companyId!,
    name: data.name,
    title: "Inbound contact",
    email: data.email,
    phone: null,
    confidence: 95,
    source: "inbound",
    isSample: false,
  });

  // Cap paid LLM spend from the public form; still qualify heuristically when over budget
  if (llmLeft > 0) {
    await qualifyLead(result.leadId);
    await generateEmailsForLead(result.leadId);
  } else {
    await qualifyLead(result.leadId, { heuristicOnly: true });
  }

  return NextResponse.json({
    ok: true,
    leadId: result.leadId,
    message: "Thanks — your request was received.",
  });
}
