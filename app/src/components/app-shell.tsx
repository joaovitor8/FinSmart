// Layout principal do app logado: barra lateral, cabeçalho e navegação móvel.
"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { AppSidebar } from "@/src/components/app-sidebar";
import { AuthNotice } from "@/src/components/auth-notice";
import { MobileHeader } from "@/src/components/mobile-header";
import { MobileNav } from "@/src/components/mobile-nav";
import type { CurrentUser } from "@/src/lib/auth-server";

export function AppShell({
  user,
  children,
}: {
  user: CurrentUser;
  children: React.ReactNode;
}) {
  const router = useRouter();

  async function logout() {
    const res = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      toast.error("Não foi possível sair. Verifique sua conexão.");
      return;
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-background">
      <AuthNotice />
      <AppSidebar user={user} onLogout={logout} />
      <MobileHeader user={user} onLogout={logout} />
      <main className="lg:ml-64 pb-24 lg:pb-0">
        <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 lg:py-8">{children}</div>
      </main>
      <MobileNav />
    </div>
  );
}
