"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { after } from "next/server";

import { mutation, userAction, UserError } from "@/src/lib/action";
import { AUTH_COOKIE } from "@/src/lib/cookie-options";
import { sendVerificationEmail } from "@/src/lib/email";
import { prisma } from "@/src/lib/prisma";
import { rateLimit } from "@/src/lib/ratelimit";
import {
  changePasswordSchema,
  deleteAccountSchema,
  updateProfileSchema,
} from "@/src/lib/schemas";
import { revokeOtherSessions } from "@/src/lib/sessions";
import { issueToken, VERIFICATION_TTL_HOURS } from "@/src/lib/tokens";

// Confere a senha atual do usuário. O limite impede que uma sessão aberta por outra
// pessoa sirva para descobrir a senha por tentativa.
async function checkPassword(userId: string, password: string, wrongMessage: string) {
  const limit = await rateLimit(`password:${userId}`, 10, 15 * 60_000);
  if (!limit.success) {
    throw new UserError("Muitas tentativas de senha. Aguarde alguns minutos.");
  }
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!(await bcrypt.compare(password, user.passwordHash))) throw new UserError(wrongMessage);
}

// Atualiza nome e/ou email do usuário.
// Trocar o email exige a senha: quem controla o email consegue redefinir a senha.
// O email novo volta a "não verificado" e os links já enviados ao antigo (verificação
// e reset de senha) deixam de valer.
export const updateProfile = mutation(async ({ userId }, input: unknown) => {
  const data = updateProfileSchema.parse(input);

  const current = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true },
  });

  if (current.email === data.email) {
    await prisma.user.update({ where: { id: userId }, data: { name: data.name } });
    return { emailChanged: false };
  }

  if (!data.currentPassword) throw new UserError("Informe sua senha para trocar o email");
  await checkPassword(userId, data.currentPassword, "Senha atual incorreta");

  const verification = issueToken(VERIFICATION_TTL_HOURS);
  const pending = { where: { userId, usedAt: null }, data: { usedAt: new Date() } };
  await prisma
    .$transaction([
      prisma.emailVerificationToken.updateMany(pending),
      prisma.passwordResetToken.updateMany(pending),
      prisma.user.update({
        where: { id: userId },
        data: { name: data.name, email: data.email, emailVerifiedAt: null },
      }),
      prisma.emailVerificationToken.create({ data: { userId, ...verification.data } }),
    ])
    .catch((err) => {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new UserError("Este email já está em uso");
      }
      throw err;
    });

  // Se o envio falhar, o usuário pode pedir outro link nas configurações
  after(() =>
    sendVerificationEmail({ to: data.email, name: data.name, token: verification.token }).catch(
      (err) => console.error("Falha ao enviar email de verificação após troca:", err),
    ),
  );
  return { emailChanged: true };
});

// Envia um novo link de verificação para o email atual.
export const resendVerificationEmail = userAction(async ({ userId }) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, name: true, emailVerifiedAt: true },
  });
  if (user.emailVerifiedAt) throw new UserError("Seu email já está verificado");

  const limit = await rateLimit(`resend-verification:${userId}`, 3, 60 * 60_000);
  if (!limit.success) {
    throw new UserError("Você já pediu vários links. Tente de novo mais tarde.");
  }

  const verification = issueToken(VERIFICATION_TTL_HOURS);
  await prisma.emailVerificationToken.create({ data: { userId, ...verification.data } });
  try {
    await sendVerificationEmail({ to: user.email, name: user.name, token: verification.token });
  } catch (err) {
    console.error("Falha ao reenviar email de verificação:", err);
    throw new UserError("Não foi possível enviar o email agora. Tente mais tarde.");
  }
});

// Troca senha exigindo a senha atual. Revoga TODAS as outras sessões pra que
// dispositivos com cookies antigos sejam deslogados imediatamente.
export const changePassword = mutation(async ({ userId, sessionId }, input: unknown) => {
  const data = changePasswordSchema.parse(input);
  await checkPassword(userId, data.currentPassword, "Senha atual incorreta");

  const passwordHash = await bcrypt.hash(data.newPassword, 12);

  // Atomicamente: troca a senha e marca tokens de reset pendentes como usados.
  // Se a troca foi por suspeita de comprometimento, qualquer link de reset
  // ainda em circulação (caixa de email da vítima) deixa de funcionar.
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.passwordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    }),
  ]);

  // Mantém a sessão atual ativa, derruba as outras
  await revokeOtherSessions(userId, sessionId);
});

// Exclui a conta e tudo associado (FKs cascade no schema). Limpa cookie.
export const deleteAccount = userAction(async ({ userId }, input: unknown) => {
  const data = deleteAccountSchema.parse(input);
  await checkPassword(userId, data.password, "Senha incorreta");

  // onDelete: Cascade em User remove tudo (sessões, categorias, transactions, budgets, fees, goals)
  await prisma.user.delete({ where: { id: userId } });

  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE);
});
