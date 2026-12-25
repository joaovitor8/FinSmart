// Casca das Server Actions chamadas pelo client. Em produção o Next troca a mensagem
// de qualquer erro lançado por uma action por um texto genérico, então o erro volta
// como valor; no client, `unwrap()` o transforma de novo em exceção.
import "server-only";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";

import { getSession, type AuthSession } from "@/src/lib/auth-server";
import type { ActionResult } from "@/src/lib/unwrap";

// Erro cuja mensagem pode ser mostrada ao usuário. Qualquer outro vira texto genérico.
export class UserError extends Error {}

export function userAction<Args extends unknown[], T>(
  fn: (session: AuthSession, ...args: Args) => Promise<T>,
) {
  return async (...args: Args): Promise<ActionResult<T>> => {
    try {
      const session = await getSession();
      if (!session) throw new UserError("Sua sessão expirou. Entre novamente.");
      return { ok: true, data: await fn(session, ...args) };
    } catch (err) {
      if (err instanceof UserError) return { ok: false, error: err.message };
      if (err instanceof ZodError) {
        return { ok: false, error: err.issues[0]?.message ?? "Dados inválidos" };
      }
      console.error("Erro em server action:", err);
      return { ok: false, error: "Algo deu errado. Tente novamente." };
    }
  };
}

// Action que grava dados: ao terminar, renova todas as páginas do app logado.
export function mutation<Args extends unknown[], T>(
  fn: (session: AuthSession, ...args: Args) => Promise<T>,
) {
  return userAction(async (session, ...args: Args) => {
    const data = await fn(session, ...args);
    revalidatePath("/main", "layout");
    return data;
  });
}
