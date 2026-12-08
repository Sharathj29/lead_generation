import nodemailer from "nodemailer";
import { hasSmtpConfig } from "@/lib/config/env";

export type SendPayload = {
  to: string;
  subject: string;
  body: string;
  from?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  unsubscribeUrl?: string;
};

export type SendResult = {
  ok: boolean;
  provider: "smtp" | "demo" | "instantly";
  messageId?: string;
  error?: string;
};

export interface EmailTransport {
  name: "smtp" | "demo" | "instantly";
  send(payload: SendPayload): Promise<SendResult>;
}

class DemoTransport implements EmailTransport {
  name = "demo" as const;
  async send(payload: SendPayload): Promise<SendResult> {
    return {
      ok: true,
      provider: "demo",
      messageId: `<demo-${Date.now()}-${payload.to.replace(/[^a-z0-9]/gi, "")}@signalreach.local>`,
    };
  }
}

class SmtpTransport implements EmailTransport {
  name = "smtp" as const;
  async send(payload: SendPayload): Promise<SendResult> {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const from = payload.from || process.env.SMTP_FROM!;
    const unsubscribe = payload.unsubscribeUrl;

    const body = unsubscribe
      ? `${payload.body}\n\n---\nUnsubscribe: ${unsubscribe}`
      : payload.body;

    try {
      const info = await transporter.sendMail({
        from,
        to: payload.to,
        subject: payload.subject,
        text: body,
        replyTo: payload.replyTo || process.env.SMTP_REPLY_TO || from,
        headers: {
          ...(unsubscribe
            ? { "List-Unsubscribe": `<${unsubscribe}>` }
            : {}),
          ...payload.headers,
        },
      });
      return {
        ok: true,
        provider: "smtp",
        messageId: info.messageId,
      };
    } catch (err) {
      return {
        ok: false,
        provider: "smtp",
        error: err instanceof Error ? err.message : "SMTP send failed",
      };
    }
  }
}

class InstantlyTransport implements EmailTransport {
  name = "instantly" as const;
  async send(payload: SendPayload): Promise<SendResult> {
    void payload;
    return {
      ok: false,
      provider: "instantly",
      error:
        "Instantly.ai adapter stub. Set EMAIL_TRANSPORT=instantly and implement API calls in src/lib/email/transport.ts",
    };
  }
}

export function getEmailTransport(forceDemo = false): EmailTransport {
  const preferred = (process.env.EMAIL_TRANSPORT || "smtp").toLowerCase();
  if (forceDemo || preferred === "demo" || !hasSmtpConfig()) {
    return new DemoTransport();
  }
  if (preferred === "instantly") {
    return new InstantlyTransport();
  }
  return new SmtpTransport();
}
