import { NextResponse } from "next/server";
import { getAdminCredentials, getSession, verifyAdminPassword } from "@/lib/auth";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  const password = String(body.password || "");
  const admin = getAdminCredentials();

  if (email !== admin.email || !(await verifyAdminPassword(password))) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  const session = await getSession();
  session.admin = true;
  session.email = email;
  await session.save();

  return NextResponse.json({ ok: true, email });
}
