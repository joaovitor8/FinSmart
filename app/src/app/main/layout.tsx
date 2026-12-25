// Layout do app autenticado. Faz a validação completa da sessão (JWT + não revogada no
// DB): o proxy só confere a assinatura do JWT. As páginas repetem a checagem ao buscar
// dados, porque o layout não roda de novo na navegação entre elas.
import { AppShell } from "@/src/components/app-shell";
import { requireUser } from "@/src/lib/auth-server";

export default async function MainLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <AppShell user={await requireUser()}>{children}</AppShell>;
}
