import { after, NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { prisma } from "@/src/lib/prisma";
import { registerSchema } from "@/src/lib/schemas";
import { seedDefaultCategories } from "@/src/lib/seed";
import { rateLimit, getClientIp } from "@/src/lib/ratelimit";
import { issueToken, VERIFICATION_TTL_HOURS } from "@/src/lib/tokens";
import { sendVerificationEmail } from "@/src/lib/email";

export async function POST(request: Request) {
  try {
    // Anti criação em massa de contas: limita cadastros por IP
    const limit = await rateLimit(`register:${getClientIp(request)}`, 5, 10 * 60_000);
    if (!limit.success) {
      return NextResponse.json(
        { error: "Muitas tentativas de cadastro. Aguarde alguns minutos e tente novamente." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    // Valida e normaliza payload (zod já faz lowercase/trim no email)
    const parsed = registerSchema.safeParse(await request.json());
    if (!parsed.success) {
      const first = parsed.error.issues[0]?.message ?? "Dados inválidos";
      return NextResponse.json({ error: first }, { status: 400 });
    }
    const { email, password, name } = parsed.data;

    // Email já cadastrado? Em vez de devolver erro (vaza enumeração de contas),
    // simula sucesso. O frontend redireciona pra /login e o usuário descobre lá
    // se a conta era dele (login funciona) ou não.
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      // Pad de timing: roda um bcrypt.hash descartado pra resposta levar o mesmo
      // tempo do caminho normal — senão o atacante mede o delta e descobre.
      await bcrypt.hash(password, 12);
      return NextResponse.json({ success: true }, { status: 201 });
    }

    // Hash + create + seed + token de verificação numa transação atômica
    const passwordHash = await bcrypt.hash(password, 12);
    const verification = issueToken(VERIFICATION_TTL_HOURS);

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email, name, passwordHash },
      });
      await seedDefaultCategories(user.id, tx);
      await tx.emailVerificationToken.create({
        data: { userId: user.id, ...verification.data },
      });
    });

    // Envia o email depois da resposta: não atrasa o cadastro, não o desfaz se a Resend
    // falhar (dá para pedir reenvio em Configurações) e o tempo de resposta não revela
    // se o email já tinha conta.
    after(() =>
      sendVerificationEmail({ to: email, name, token: verification.token }).catch((err) =>
        console.error("Falha ao enviar email de verificação:", err),
      ),
    );

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("Erro no registro:", error);
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 });
  }
}
