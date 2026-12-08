import { NextResponse } from "next/server";
import { addSuppression } from "@/lib/campaign/process";
import { bootstrap } from "@/lib/db/bootstrap";
import { escapeHtml, verifyUnsubscribeToken } from "@/lib/security/crypto";

function htmlPage(title: string, message: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(
    title
  )}</title></head><body style="font-family:system-ui;padding:40px;max-width:40rem">
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(message)}</p>
    </body></html>`;
}

export async function GET(request: Request) {
  await bootstrap();
  const token = new URL(request.url).searchParams.get("token");
  if (!token) {
    return new Response(htmlPage("Invalid link", "This unsubscribe link is missing a token."), {
      status: 400,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  }

  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return new Response(htmlPage("Invalid link", "This unsubscribe link is invalid or expired."), {
      status: 400,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  }

  await addSuppression(email, "unsubscribe");
  return new Response(
    htmlPage("Unsubscribed", `${email} has been added to the suppression list.`),
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      },
    }
  );
}

export async function POST(request: Request) {
  await bootstrap();
  const body = await request.json().catch(() => ({}));
  const token = typeof body.token === "string" ? body.token : "";
  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return NextResponse.json({ error: "Valid signed token required" }, { status: 400 });
  }
  await addSuppression(email, body.reason || "unsubscribe");
  return NextResponse.json({ ok: true });
}
