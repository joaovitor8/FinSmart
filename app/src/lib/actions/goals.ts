"use server";

import { prisma } from "@/src/lib/prisma";
import { mutation, UserError } from "@/src/lib/action";
import { requireUserId } from "@/src/lib/auth-server";
import {
  goalSchema,
  goalProgressSchema,
} from "@/src/lib/schemas";
import type { GoalDTO } from "@/src/lib/types";

// Converte o registro do Prisma (Decimal) para DTO serializável.
function toDTO(g: {
  id: string;
  name: string;
  target: { toString(): string };
  current: { toString(): string };
  icon: string;
  color: string;
}): GoalDTO {
  return {
    id: g.id,
    name: g.name,
    target: Number(g.target.toString()),
    current: Number(g.current.toString()),
    icon: g.icon,
    color: g.color,
  };
}

// Lista as metas do usuário logado.
export async function listGoals(): Promise<GoalDTO[]> {
  const userId = await requireUserId();
  const goals = await prisma.goal.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return goals.map(toDTO);
}

// Cria uma meta.
export const createGoal = mutation(async ({ userId }, input: unknown) => {
  const data = goalSchema.parse(input);

  await prisma.goal.create({
    data: { userId, ...data },
  });
});

// Atualiza dados gerais da meta (nome, alvo, ícone, cor).
export const updateGoal = mutation(async ({ userId }, id: string, input: unknown) => {
  const data = goalSchema.parse(input);

  const result = await prisma.goal.updateMany({
    where: { id, userId },
    data,
  });
  if (result.count === 0) throw new UserError("Meta não encontrada");
});

// Soma um valor ao "current" (progresso da meta).
export const addToGoalProgress = mutation(async ({ userId }, id: string, input: unknown) => {
  const { amount } = goalProgressSchema.parse(input);

  // Soma no próprio banco: ler e gravar em dois passos perderia um dos valores
  // se dois aportes chegassem juntos.
  const result = await prisma.goal.updateMany({
    where: { id, userId },
    data: { current: { increment: amount } },
  });
  if (result.count === 0) throw new UserError("Meta não encontrada");
});

// Remove a meta.
export const deleteGoal = mutation(async ({ userId }, id: string) => {
  const result = await prisma.goal.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new UserError("Meta não encontrada");
});
