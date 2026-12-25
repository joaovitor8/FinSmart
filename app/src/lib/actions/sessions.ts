"use server";

import { mutation, UserError } from "@/src/lib/action";
import { requireSession } from "@/src/lib/auth-server";
import {
  listSessions as listSessionsDb,
  revokeSession as revokeSessionDb,
  revokeOtherSessions as revokeOtherSessionsDb,
  type SessionDTO,
} from "@/src/lib/sessions";

// Lista as sessões ativas do usuário, marcando qual é a atual.
export async function listSessions(): Promise<SessionDTO[]> {
  const { userId, sessionId } = await requireSession();
  return listSessionsDb(userId, sessionId);
}

// Revoga uma sessão específica. Não permite revogar a sessão atual aqui —
// pra deslogar a sessão atual, o usuário usa o botão "Sair" normal.
export const revokeSession = mutation(async ({ userId, sessionId }, id: string) => {
  if (id === sessionId) {
    throw new UserError("Use o botão 'Sair' para encerrar a sessão atual");
  }
  await revokeSessionDb(id, userId);
});

// Revoga todas as outras sessões (mantém a atual).
export const revokeOtherSessions = mutation(async ({ userId, sessionId }) => ({
  revoked: await revokeOtherSessionsDb(userId, sessionId),
}));
