// Geração e hash de tokens (verificação de email, reset de senha).
// O token cru vai no link do email; só o hash (sha256) toca o DB.
// Se o DB vazar, atacante não consegue reusar tokens.
import "server-only";
import { randomBytes, createHash } from "crypto";

// Gera 32 bytes aleatórios em base64url (URL-safe). ~43 chars.
function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

// Token novo com validade: `token` vai no link; `data` é o que se grava no DB.
export function issueToken(ttlHours: number) {
  const token = generateToken();
  return {
    token,
    data: {
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + ttlHours * 60 * 60 * 1000),
    },
  };
}

// Validade do link de confirmação de email (o texto do email cita o mesmo prazo).
export const VERIFICATION_TTL_HOURS = 24;

// Hash sha256 do token. Mesmo input → mesmo hash, então dá pra buscar no DB.
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
