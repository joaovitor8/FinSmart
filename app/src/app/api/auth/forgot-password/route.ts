import { after, NextResponse } from "next/server";

import { prisma } from "@/src/lib/prisma";
import { forgotPasswordSchema } from "@/src/lib/schemas";
import { rateLimit, getClientIp } from "@/src/lib/ratelimit";
import { issueToken } from "@/src/lib/tokens";
import { sendPasswordResetEmail } from "@/src/lib/email";

const RESET_TTL_HOURS = 1;

async function sendResetLink(email: string): Promise<void> {
  try {
    // Impede encher a caixa de entrada de alguém trocando de IP
    const limit = await rateLimit(`forgot-email:${email}`, 3, 60 * 60_000);
    if (!limit.success) return;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return;

    const reset = issueToken(RESET_TTL_HOURS);
    await prisma.passwordResetToken.create({ data: { userId: user.id, ...reset.data } });
    await sendPasswordResetEmail({ to: email, name: user.name, token: reset.token });
  } catch (err) {
    console.error("Falha ao enviar email de reset:", err);
  }
}

export async function POST(request: Request) {
  try {
    // Rate-limit duplo: por IP aqui e por email mais abaixo
    const ip = getClientIp(request);
    const limit = await rateLimit(`forgot:${ip}`, 5, 15 * 60_000);
    if (!limit.success) {
      return NextResponse.json(
        { error: "Muitas tentativas. Aguarde alguns minutos." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    const parsed = forgotPasswordSchema.safeParse(await request.json());
    if (!parsed.success) {
      // Não vaza o motivo do erro pra evitar enumeração
      return NextResponse.json({ success: true });
    }
    const { email } = parsed.data;

    // SEMPRE responde sucesso, exista ou não o usuário — anti-enumeração. O envio roda
    // depois da resposta para o tempo dela também não revelar se a conta existe.
    after(() => sendResetLink(email));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro no forgot-password:", error);
    // Mesmo erro interno: retorna sucesso pra não vazar nada
    return NextResponse.json({ success: true });
  }
}
