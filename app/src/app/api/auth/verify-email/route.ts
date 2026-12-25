import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { hashToken } from "@/src/lib/tokens";
import { rateLimit, getClientIp } from "@/src/lib/ratelimit";

// GET porque o link no email é clicável. Sucesso/erro redireciona pra /login
// com query param indicando o resultado (a página mostra um toast).
export async function GET(request: Request) {
  const url = new URL(request.url);
  // Atrás de proxy, a origem de request.url pode ser o endereço interno do servidor
  const redirectTo = (result: "ok" | "expired" | "invalid") =>
    NextResponse.redirect(new URL(`/login?verified=${result}`, process.env.APP_URL ?? url.origin));

  // Tokens são 256 bits aleatórios — brute force é impraticável, mas o rate-limit
  // por IP evita pegada gratuita no DB e abuso de redirect.
  const limit = await rateLimit(`verify-email:${getClientIp(request)}`, 30, 60 * 60_000);
  if (!limit.success) {
    return redirectTo("invalid");
  }

  const rawToken = url.searchParams.get("token");

  if (!rawToken) {
    return redirectTo("invalid");
  }

  const tokenHash = hashToken(rawToken);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return redirectTo("expired");
  }

  // Marca token como usado + carimba emailVerifiedAt no usuário (transação)
  await prisma.$transaction([
    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
  ]);

  return redirectTo("ok");
}
