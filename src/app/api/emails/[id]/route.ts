import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { bootstrap } from "@/lib/db/bootstrap";
import { approveEmail, updateEmailDraft } from "@/lib/ai/emails";
import { db } from "@/lib/db";
import { emails } from "@/lib/db/schema";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await bootstrap();
  const identity = await requireUser(request);
  if (identity instanceof Response) return identity;

  const { id } = await context.params;
  const body = await request.json();
  const emailId = Number(id);

  if (body.action === "approve") {
    const email = await approveEmail(emailId);
    return NextResponse.json({ email });
  }

  if (body.action === "mark_linkedin_sent") {
    await db
      .update(emails)
      .set({
        linkedinMarkedSentAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(emails.id, emailId));
    const rows = await db.select().from(emails).where(eq(emails.id, emailId)).limit(1);
    return NextResponse.json({ email: rows[0] });
  }

  const email = await updateEmailDraft(emailId, {
    subject: body.subject,
    body: body.body,
    status: body.status,
  });
  return NextResponse.json({ email });
}
