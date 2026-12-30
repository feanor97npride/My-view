"use client";

import { useEffect, useState } from "react";

type State = "loading" | "hidden" | "unsupported" | "off" | "on";

const keyBytes = (base64url: string) =>
  Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function currentSubscription() {
  return (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription() ?? null;
}

// Turns on, for this device, the daily notice of bills to pay. Hidden until the server has its keys.
export default function FinancePush() {
  const [state, setState] = useState<State>("loading");
  const [publicKey, setPublicKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    void (async () => {
      const sub = supported() ? await currentSubscription() : null;
      const res = await fetch(`/api/push${sub ? `?endpoint=${encodeURIComponent(sub.endpoint)}` : ""}`, { cache: "no-store" });
      const data = res.ok ? ((await res.json()) as { publicKey: string | null; active: boolean }) : null;
      if (!data?.publicKey) return setState("hidden");
      setPublicKey(data.publicKey);
      setState(!supported() ? "unsupported" : data.active ? "on" : "off");
    })().catch(() => setState("hidden"));
  }, []);

  const turnOn = async () => {
    setBusy(true);
    setNote("");
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setNote("O navegador bloqueou as notificações deste site. Libere nas configurações dele e tente de novo.");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      const { pushManager } = await navigator.serviceWorker.ready;
      const sub = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      const res = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON(), test: true }),
      });
      const data = (await res.json()) as { delivered?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error);
      setState("on");
      setNote(data.delivered ? "Enviamos uma notificação de teste." : "Ligado, mas a notificação de teste não saiu.");
    } catch {
      setNote("Não foi possível ligar os avisos neste aparelho.");
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    setNote("");
    const sub = await currentSubscription().catch(() => null);
    if (sub) {
      const res = await fetch(`/api/push?endpoint=${encodeURIComponent(sub.endpoint)}`, { method: "DELETE" }).catch(() => null);
      if (res?.ok) {
        await sub.unsubscribe().catch(() => false);
        setState("off");
      } else setNote("Não foi possível desligar. Tente de novo.");
    } else setState("off");
    setBusy(false);
  };

  if (state === "loading" || state === "hidden") return null;

  return (
    <section aria-label="Avisos de contas" className="card flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="m-0 text-sm font-bold text-ink">Avisos no aparelho</h2>
        <p className="m-0 text-xs text-mute">
          {state === "unsupported"
            ? "Este navegador não recebe avisos. No iPhone, adicione o portal à Tela de Início e abra por lá."
            : state === "on"
              ? "Ligados neste aparelho: de manhã, as contas atrasadas e as que vencem hoje e amanhã."
              : "Receba de manhã, mesmo com o portal fechado, as contas que vencem hoje e amanhã."}
        </p>
        <p role="status" className="m-0 text-xs font-semibold text-ink">{note}</p>
      </div>
      {state !== "unsupported" && (
        <button type="button" disabled={busy} onClick={() => void (state === "on" ? turnOff() : turnOn())} className="btn spring-btn text-sm disabled:opacity-60">
          {busy ? "Aguarde…" : state === "on" ? "Desligar avisos" : "Ligar avisos"}
        </button>
      )}
    </section>
  );
}
