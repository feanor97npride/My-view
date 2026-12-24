"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import RetryNotice from "@/components/retry-notice";
import { BentoCard } from "@/components/ui";
import { canAccessPath, type ModulePath } from "@/lib/access-model";

export default function RouteAccessGuard({
  allowedModules,
  isAdmin,
  active,
  unavailable = false,
  children,
}: {
  allowedModules: ModulePath[];
  isAdmin: boolean;
  active: boolean;
  unavailable?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() || "/";

  if (unavailable) {
    return (
      <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-col justify-center gap-4 p-6">
        <h1 className="font-display text-2xl font-bold tracking-tight">Permissões indisponíveis</h1>
        <RetryNotice message="Não foi possível verificar suas permissões agora. Tente novamente em instantes." />
      </main>
    );
  }

  if (!active) {
    return (
      <main className="mx-auto flex min-h-[70vh] w-full max-w-xl items-center justify-center p-6">
        <BentoCard className="flex w-full flex-col items-start gap-4 p-8">
          <span className="kicker">Acesso suspenso</span>
          <h1 className="font-display text-2xl font-bold tracking-tight">Conta temporariamente desativada</h1>
          <p className="m-0 text-sm leading-relaxed text-mute">
            O administrador do portal desativou o acesso para esta conta. Entre em contato com o administrador master se precisar reativar.
          </p>
        </BentoCard>
      </main>
    );
  }

  if (!canAccessPath(pathname, allowedModules, isAdmin)) {
    const fallbackHref = allowedModules[0] ?? "/";
    return (
      <main className="mx-auto flex min-h-[70vh] w-full max-w-xl items-center justify-center p-6">
        <BentoCard className="flex w-full flex-col items-start gap-4 p-8">
          <span className="kicker">Acesso restrito</span>
          <h1 className="font-display text-2xl font-bold tracking-tight">Você não tem permissão para esta tela</h1>
          <p className="m-0 text-sm leading-relaxed text-mute">
            Esta área está bloqueada para o seu perfil de acesso. Caso precise visualizar este módulo, solicite liberação ao administrador do portal.
          </p>
          {allowedModules.length > 0 && fallbackHref !== pathname && (
            <Link href={fallbackHref} className="btn btn-primary spring-btn no-underline">
              Voltar para área permitida
            </Link>
          )}
        </BentoCard>
      </main>
    );
  }

  return <>{children}</>;
}
