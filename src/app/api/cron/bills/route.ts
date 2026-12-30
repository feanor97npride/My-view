import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendBillAlerts } from "@/lib/bill-alerts";

export const maxDuration = 60;

// Called once a day by Vercel Cron (vercel.json), which sends CRON_SECRET in the Authorization header.
function fromCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(req: Request) {
  if (!fromCron(req)) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  return NextResponse.json(await sendBillAlerts());
}
