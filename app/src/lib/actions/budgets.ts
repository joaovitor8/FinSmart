"use server";

import { prisma } from "@/src/lib/prisma";
import { mutation, UserError } from "@/src/lib/action";
import { requireCategory } from "@/src/lib/category";
import { budgetSchema } from "@/src/lib/schemas";

// Cria ou atualiza o budget de uma categoria.
export const upsertBudget = mutation(async ({ userId }, input: unknown) => {
  const data = budgetSchema.parse(input);
  await requireCategory(userId, data.categoryId, "EXPENSE");

  await prisma.budget.upsert({
    where: { categoryId: data.categoryId },
    create: { userId, categoryId: data.categoryId, amount: data.amount },
    update: { amount: data.amount },
  });
});

// Remove o budget de uma categoria.
export const deleteBudget = mutation(async ({ userId }, categoryId: string) => {
  const result = await prisma.budget.deleteMany({
    where: { categoryId, userId },
  });
  if (result.count === 0) throw new UserError("Orçamento não encontrado");
});
