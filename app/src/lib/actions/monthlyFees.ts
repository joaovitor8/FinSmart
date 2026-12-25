"use server";

import { prisma } from "@/src/lib/prisma";
import { mutation, UserError } from "@/src/lib/action";
import { requireUserId } from "@/src/lib/auth-server";
import { requireCategory } from "@/src/lib/category";
import { monthlyFeeSchema } from "@/src/lib/schemas";
import { dateInputToUTC } from "@/src/lib/format";
import type { MonthlyFeeDTO } from "@/src/lib/types";

type DbFee = {
  id: string;
  name: string;
  amount: { toString(): string };
  frequency: string;
  date: Date;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
    type: "INCOME" | "EXPENSE" | "BOTH";
  };
};

function toDTO(f: DbFee): MonthlyFeeDTO {
  return {
    id: f.id,
    name: f.name,
    amount: Number(f.amount.toString()),
    category: {
      id: f.category.id,
      name: f.category.name,
      icon: f.category.icon,
      color: f.category.color,
      type: f.category.type,
    },
    frequency: f.frequency,
    date: f.date.toISOString(),
  };
}

// Lista mensalidades do usuário.
export async function listMonthlyFees(): Promise<MonthlyFeeDTO[]> {
  const userId = await requireUserId();
  const fees = await prisma.monthlyFees.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    include: { category: true },
  });
  return fees.map(toDTO);
}

// Cria uma mensalidade.
export const createMonthlyFee = mutation(async ({ userId }, input: unknown) => {
  const data = monthlyFeeSchema.parse(input);
  // Mensalidade é sempre uma saída
  await requireCategory(userId, data.categoryId, "EXPENSE");

  await prisma.monthlyFees.create({
    data: {
      userId,
      name: data.name,
      amount: data.amount,
      categoryId: data.categoryId,
      frequency: data.frequency,
      date: dateInputToUTC(data.date),
    },
  });
});

// Atualiza uma mensalidade.
export const updateMonthlyFee = mutation(async ({ userId }, id: string, input: unknown) => {
  const data = monthlyFeeSchema.parse(input);
  // Mensalidade é sempre uma saída
  await requireCategory(userId, data.categoryId, "EXPENSE");

  const result = await prisma.monthlyFees.updateMany({
    where: { id, userId },
    data: {
      name: data.name,
      amount: data.amount,
      categoryId: data.categoryId,
      frequency: data.frequency,
      date: dateInputToUTC(data.date),
    },
  });
  if (result.count === 0) throw new UserError("Mensalidade não encontrada");
});

// Remove uma mensalidade.
export const deleteMonthlyFee = mutation(async ({ userId }, id: string) => {
  const result = await prisma.monthlyFees.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new UserError("Mensalidade não encontrada");
});
