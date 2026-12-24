import { redirect } from "next/navigation";
import { MASTER_ADMIN_EMAIL, getAccessConfig, getCurrentUserAccess, listKnownEmails } from "@/lib/access";
import RetryNotice from "@/components/retry-notice";
import AdminView from "./admin-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Administração" };

export default async function AdminPage() {
  const access = await getCurrentUserAccess();
  if (!access.isAdmin) {
    redirect("/");
  }

  const [config, knownEmails] = await Promise.all([getAccessConfig(), listKnownEmails()]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8">
      <header className="spring-card spring-d1 flex flex-col gap-1.5">
        <span className="kicker">Administração</span>
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
          Controle de Acesso e Menus
        </h1>
        <p className="m-0 text-sm text-mute">
          Defina quais telas e menus cada usuário pode visualizar no MY-VIEW. O usuário{" "}
          <strong className="text-ink">{MASTER_ADMIN_EMAIL}</strong> possui acesso total permanente como Admin Master.
        </p>
      </header>

      {config ? (
        <AdminView initialConfig={config} knownEmails={knownEmails} masterAdmin={MASTER_ADMIN_EMAIL} />
      ) : (
        <RetryNotice message="Não foi possível ler as regras de acesso agora. A edição fica bloqueada para não sobrescrever as permissões salvas." />
      )}
    </main>
  );
}
