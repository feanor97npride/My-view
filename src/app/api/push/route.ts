import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { denyApi } from "@/lib/api-guard";
import { deleteSubscription, listSubscriptions, pushKeys, saveSubscription, sendPush } from "@/lib/push";
import { parseSubscription } from "@/lib/push-model";

async function userEmail(): Promise<string> {
  return (await auth())?.user?.email?.trim().toLowerCase() ?? "";
}

// Public key for the browser and, with ?endpoint=, whether this device is on for this account.
export async function GET(req: Request) {
  const denied = await denyApi("finance");
  if (denied) return denied;
  const keys = pushKeys();
  const endpoint = new URL(req.url).searchParams.get("endpoint");
  const active = !!keys && !!endpoint && (await listSubscriptions(await userEmail())).some((s) => s.endpoint === endpoint);
  return NextResponse.json({ publicKey: keys?.publicKey ?? null, active });
}

// Turns the notices on for this device and sends one right away, so the user sees that it works.
export async function POST(req: Request) {
  const denied = await denyApi("finance");
  if (denied) return denied;
  if (!pushKeys()) return NextResponse.json({ error: "Avisos ainda não configurados no servidor." }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { subscription?: unknown; test?: boolean } | null;
  const target = parseSubscription(body?.subscription);
  if (!target) return NextResponse.json({ error: "Inscrição inválida." }, { status: 400 });
  await saveSubscription(await userEmail(), target);
  const delivered =
    body?.test === true &&
    (await sendPush(target, { title: "Avisos ligados", body: "Você receberá as contas que vencem hoje e amanhã.", url: "/financeiro" }));
  return NextResponse.json({ ok: true, delivered });
}

export async function DELETE(req: Request) {
  const denied = await denyApi("finance");
  if (denied) return denied;
  const endpoint = new URL(req.url).searchParams.get("endpoint") ?? "";
  await deleteSubscription(await userEmail(), endpoint);
  return NextResponse.json({ ok: true });
}
