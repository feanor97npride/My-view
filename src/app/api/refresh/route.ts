import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { denyApi } from "@/lib/api-guard";

export async function POST() {
  const denied = await denyApi();
  if (denied) return denied;
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  revalidateTag("tasks");
  revalidateTag("emails");
  revalidateTag("emails-awaiting");
  revalidateTag("calendar");
  revalidateTag("prefs");
  return NextResponse.json({ ok: true });
}
