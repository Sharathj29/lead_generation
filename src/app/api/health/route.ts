import { NextResponse } from "next/server";
import { bootstrap } from "@/lib/db/bootstrap";

export async function GET() {
  await bootstrap();
  return NextResponse.json({ ok: true, service: "signalreach" });
}
