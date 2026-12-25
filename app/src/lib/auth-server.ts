// Helpers de autenticação para uso em Server Components e Server Actions.
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { verifyToken } from "@/src/lib/auth";
import { AUTH_COOKIE } from "@/src/lib/cookie-options";
import { prisma } from "@/src/lib/prisma";
import { validateSession } from "@/src/lib/sessions";

export type AuthSession = { userId: string; sessionId: string };

// Retorna ID do usuário + da sessão a partir do cookie.
// Faz verificação completa: assinatura JWT + consulta no DB pra confirmar
// que a sessão não foi revogada. `cache` evita repetir a consulta no mesmo request
// (layout + página + queries).
export const getSession = cache(async (): Promise<AuthSession | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE)?.value;
  if (!token) return null;

  const payload = await verifyToken(token);
  if (!payload) return null;

  const valid = await validateSession(payload.sessionId, payload.userId);
  return valid ? { userId: payload.userId, sessionId: payload.sessionId } : null;
});

// Para páginas: sem sessão válida, manda pro login. O `expired` avisa o proxy para
// descartar o cookie — ele só confere a assinatura do JWT, então sem isso devolveria
// o usuário ao dashboard e os dois ficariam se redirecionando.
export async function requireSession(): Promise<AuthSession> {
  return (await getSession()) ?? redirect("/login?expired=1");
}

export async function requireUserId(): Promise<string> {
  return (await requireSession()).userId;
}

export type CurrentUser = { name: string | null; email: string; emailVerified: boolean };

// Dados do usuário logado para exibir na interface (nunca inclui o passwordHash).
export async function requireUser(): Promise<CurrentUser> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: await requireUserId() },
    select: { name: true, email: true, emailVerifiedAt: true },
  });
  return { name: user.name, email: user.email, emailVerified: user.emailVerifiedAt !== null };
}
