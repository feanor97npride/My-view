"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BentoCard, SectionHeader } from "@/components/ui";
import {
  ALL_MODULE_PATHS,
  APP_MODULES,
  MASTER_ADMIN_EMAIL,
  type AccessConfig,
  type ModulePath,
  type UserAccessRule,
  type UserRole,
} from "@/lib/access-model";

const BASIC_MODULES: ModulePath[] = ["/", "/semana", "/emails"];

export default function AdminView({
  initialConfig,
  knownEmails,
}: {
  initialConfig: AccessConfig;
  knownEmails: string[];
}) {
  const router = useRouter();
  const [config, setConfig] = useState<AccessConfig>(initialConfig);
  const [defaultModules, setDefaultModules] = useState<ModulePath[]>(initialConfig.defaultModules);

  // User editor form state
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("user");
  const [active, setActive] = useState(true);
  const [modules, setModules] = useState<ModulePath[]>(initialConfig.defaultModules);
  const [note, setNote] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const configuredUsers = Object.values(config.users).sort((a, b) => a.email.localeCompare(b.email));
  const unlistedKnown = knownEmails.filter((e) => e !== MASTER_ADMIN_EMAIL && !(e in config.users));
  const totalAdmins = 1 + configuredUsers.filter((u) => u.active && u.role === "admin").length;
  const totalActive = 1 + configuredUsers.filter((u) => u.active).length;

  const toggleDefaultModule = (href: ModulePath) => {
    setDefaultModules((prev) => (prev.includes(href) ? prev.filter((x) => x !== href) : [...prev, href]));
  };

  const toggleUserModule = (href: ModulePath) => {
    setModules((prev) => (prev.includes(href) ? prev.filter((x) => x !== href) : [...prev, href]));
  };

  const loadForEdit = (targetEmail: string) => {
    const existing = config.users[targetEmail];
    setEmail(targetEmail);
    if (existing) {
      setRole(existing.role);
      setActive(existing.active);
      setModules(existing.modules);
      setNote(existing.note ?? "");
    } else {
      setRole("user");
      setActive(true);
      setModules([...config.defaultModules]);
      setNote("");
    }
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveDefaults = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setDefaults", defaultModules }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; config?: AccessConfig; error?: string };
      if (!res.ok || !j.ok || !j.config) throw new Error(j.error ?? `Erro ${res.status}`);
      setConfig(j.config);
      setDefaultModules(j.config.defaultModules);
      setFeedback({ kind: "ok", text: "Perfil padrão de telas salvo com sucesso." });
      router.refresh();
    } catch (err) {
      setFeedback({ kind: "err", text: err instanceof Error ? err.message : "Erro ao salvar perfil padrão." });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setFeedback({ kind: "err", text: "Informe um endereço de e-mail Google válido." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsertUser",
          email: cleanEmail,
          role,
          active,
          modules: role === "admin" ? ALL_MODULE_PATHS : modules,
          note,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; config?: AccessConfig; error?: string };
      if (!res.ok || !j.ok || !j.config) throw new Error(j.error ?? `Erro ${res.status}`);
      setConfig(j.config);
      setEmail("");
      setRole("user");
      setActive(true);
      setModules(j.config.defaultModules);
      setNote("");
      setFeedback({ kind: "ok", text: `Permissões de ${cleanEmail} salvas com sucesso.` });
      router.refresh();
    } catch (err) {
      setFeedback({ kind: "err", text: err instanceof Error ? err.message : "Erro ao salvar usuário." });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (targetEmail: string) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deleteUser", email: targetEmail }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; config?: AccessConfig; error?: string };
      if (!res.ok || !j.ok || !j.config) throw new Error(j.error ?? `Erro ${res.status}`);
      setConfig(j.config);
      setFeedback({ kind: "ok", text: `Regra personalizada de ${targetEmail} removida (volta ao perfil padrão).` });
      router.refresh();
    } catch (err) {
      setFeedback({ kind: "err", text: err instanceof Error ? err.message : "Erro ao remover regra." });
    } finally {
      setSaving(false);
    }
  };

  const moduleLabelMap = new Map<string, string>(APP_MODULES.map((m) => [m.href, m.label]));

  return (
    <div className="flex flex-col gap-6">
      {/* KPIs */}
      <section aria-label="Resumo de acessos" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="kpi-tile p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-mute">Admin Master</div>
          <div className="mt-1 truncate font-display text-sm font-bold text-primary">{MASTER_ADMIN_EMAIL}</div>
        </div>
        <div className="kpi-tile p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-mute">Administradores</div>
          <div className="mt-0.5 font-display text-2xl font-bold tabular-nums text-ink">{totalAdmins}</div>
        </div>
        <div className="kpi-tile p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-mute">Contas ativas</div>
          <div className="mt-0.5 font-display text-2xl font-bold tabular-nums text-ink">{totalActive}</div>
        </div>
        <div className="kpi-tile p-4">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-mute">Telas no padrão</div>
          <div className="mt-0.5 font-display text-2xl font-bold tabular-nums text-ink">
            {defaultModules.length}/{APP_MODULES.length}
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`${feedback.kind === "ok" ? "chip-green" : "chip-red"} flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="btn min-h-8 px-2.5 py-1 text-xs">
            Fechar
          </button>
        </div>
      )}

      {/* Formulário: adicionar/editar usuário */}
      <BentoCard className="flex flex-col gap-5">
        <SectionHeader
          title="Gerenciar permissões de usuário"
          subtitle="Cadastre um e-mail Google ou clique em Editar em um usuário abaixo para escolher exatamente quais telas e menus ele poderá ver."
        />

        <form onSubmit={handleSaveUser} className="flex flex-col gap-4">
          <div className="grid gap-3 md:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs text-mute">
              E-mail Google do usuário
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@empresa.com"
                className="min-h-11 rounded-xl border border-line-strong bg-bg px-3 text-sm text-ink"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs text-mute">
              Papel no portal
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="min-h-11 rounded-xl border border-line-strong bg-bg px-3 text-sm text-ink"
              >
                <option value="user">Usuário (telas selecionadas)</option>
                <option value="admin">Administrador (acesso total + Admin)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-mute">
              Observação (opcional)
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ex.: Consultor KES, Financeiro..."
                className="min-h-11 rounded-xl border border-line-strong bg-bg px-3 text-sm text-ink"
              />
            </label>
          </div>

          <label className="inline-flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Conta ativa (desmarque para suspender o acesso ao portal)
          </label>

          {role === "user" && (
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-bg p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-mute">
                  Telas e menus visíveis ({modules.length}/{APP_MODULES.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setModules([...ALL_MODULE_PATHS])}
                    className="btn spring-btn min-h-8 px-2.5 py-1 text-xs"
                  >
                    Marcar todas
                  </button>
                  <button
                    type="button"
                    onClick={() => setModules([...BASIC_MODULES])}
                    className="btn spring-btn min-h-8 px-2.5 py-1 text-xs"
                  >
                    Só básico (Hoje/Semana/E-mails)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModules([])}
                    className="btn spring-btn min-h-8 px-2.5 py-1 text-xs"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {APP_MODULES.map((mod) => {
                  const checked = modules.includes(mod.href);
                  return (
                    <label
                      key={mod.href}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                        checked ? "border-primary bg-primary-soft/50" : "border-line bg-card hover:border-line-strong"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleUserModule(mod.href)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-ink">{mod.label}</span>
                        <span className="block text-xs text-mute">{mod.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button type="submit" disabled={saving} className="btn btn-primary spring-btn min-h-11 px-5">
              {saving ? "Salvando…" : "Salvar permissões do usuário"}
            </button>
          </div>
        </form>
      </BentoCard>

      {/* Lista de usuários */}
      <BentoCard className="flex flex-col gap-4">
        <SectionHeader
          title="Usuários e perfis de acesso"
          subtitle="O Admin Master tem acesso irrevogável a todos os módulos. Contas sem regra específica herdam o Perfil Padrão."
        />

        <div className="flex flex-col gap-2.5">
          {/* Admin Master (sempre fixo) */}
          <div className="kpi-tile flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm font-bold text-ink">{MASTER_ADMIN_EMAIL}</span>
                <span className="chip chip-primary">Admin Master</span>
                <span className="chip chip-green">Ativo</span>
              </div>
              <p className="m-0 mt-1 text-xs text-mute">
                Acesso irrestrito a todas as {APP_MODULES.length} telas + Administração (protegido contra remoção).
              </p>
            </div>
          </div>

          {configuredUsers.map((u: UserAccessRule) => (
            <div key={u.email} className="kpi-tile flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-bold text-ink">{u.email}</span>
                  <span className={`chip ${u.role === "admin" ? "chip-violet" : "chip-slate"}`}>
                    {u.role === "admin" ? "Admin" : "Usuário"}
                  </span>
                  <span className={`chip ${u.active ? "chip-green" : "chip-red"}`}>
                    {u.active ? "Ativo" : "Suspenso"}
                  </span>
                  {u.note && <span className="text-xs text-mute">· {u.note}</span>}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {u.role === "admin" ? (
                    <span className="chip chip-blue">Todas as telas + Admin</span>
                  ) : u.modules.length === 0 ? (
                    <span className="chip chip-amber">Nenhuma tela liberada</span>
                  ) : (
                    u.modules.map((m) => (
                      <span key={m} className="chip chip-slate">
                        {moduleLabelMap.get(m) ?? m}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadForEdit(u.email)}
                  className="btn spring-btn min-h-9 px-3 py-1 text-xs"
                >
                  Editar
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDeleteUser(u.email)}
                  className="btn spring-btn min-h-9 px-3 py-1 text-xs text-mute hover:text-ink"
                >
                  Remover regra
                </button>
              </div>
            </div>
          ))}

          {unlistedKnown.map((e) => (
            <div key={e} className="kpi-tile flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-semibold text-ink">{e}</span>
                  <span className="chip chip-slate">Perfil padrão</span>
                </div>
                <p className="m-0 mt-1 text-xs text-mute">
                  Conta detectada no ambiente usando o perfil padrão ({defaultModules.length} telas).
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadForEdit(e)}
                className="btn spring-btn min-h-9 px-3 py-1 text-xs"
              >
                Personalizar
              </button>
            </div>
          ))}
        </div>
      </BentoCard>

      {/* Perfil padrão para novos usuários */}
      <BentoCard className="flex flex-col gap-4">
        <SectionHeader
          title="Perfil padrão (usuários sem regra individual)"
          subtitle="Escolha quais telas ficam visíveis automaticamente para qualquer nova conta autorizada em ALLOWED_EMAILS."
          action={
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveDefaults()}
              className="btn btn-primary spring-btn min-h-9 px-4 py-1 text-xs"
            >
              {saving ? "Salvando…" : "Salvar perfil padrão"}
            </button>
          }
        />

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {APP_MODULES.map((mod) => {
            const checked = defaultModules.includes(mod.href);
            return (
              <label
                key={mod.href}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                  checked ? "border-primary bg-primary-soft/50 font-semibold text-ink" : "border-line bg-bg text-mute"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDefaultModule(mod.href)}
                  className="h-4 w-4 shrink-0 accent-primary"
                />
                <span className="truncate">{mod.label}</span>
              </label>
            );
          })}
        </div>
      </BentoCard>
    </div>
  );
}
