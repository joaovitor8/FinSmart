"use server";

import { Prisma } from "@prisma/client";

import { prisma } from "@/src/lib/prisma";
import { mutation, UserError } from "@/src/lib/action";
import { requireUserId } from "@/src/lib/auth-server";
import { currentMonthTotals } from "@/src/lib/category";
import { categorySchema } from "@/src/lib/schemas";
import type { CategoryDTO, CategoryWithBudgetDTO } from "@/src/lib/types";

// --- helpers ---

function toCategoryDTO(c: {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: "INCOME" | "EXPENSE" | "BOTH";
}): CategoryDTO {
  return { id: c.id, name: c.name, icon: c.icon, color: c.color, type: c.type };
}

// O @@unique([userId, name]) do banco barra nomes repetidos; aqui vira mensagem legível.
function onDuplicateName(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    throw new UserError("Já existe uma categoria com esse nome.");
  }
  throw err;
}

// --- queries ---

// Lista as categorias do usuário.
export async function listCategories(): Promise<CategoryDTO[]> {
  const userId = await requireUserId();

  const items = await prisma.category.findMany({
    where: { userId },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
  return items.map(toCategoryDTO);
}

// Lista categorias com budget e gasto do mês corrente (página /main/budget).
export async function listCategoriesWithBudget(): Promise<CategoryWithBudgetDTO[]> {
  const userId = await requireUserId();

  const [categories, totals] = await Promise.all([
    prisma.category.findMany({
      where: { userId },
      include: { budget: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    }),
    currentMonthTotals(userId),
  ]);

  return categories.map((c) => {
    const sums = totals.get(c.id) ?? { spent: 0, received: 0 };
    // INCOME mostra recebimentos; demais mostram gastos
    const spentThisMonth = c.type === "INCOME" ? sums.received : sums.spent;
    return {
      id: c.id,
      name: c.name,
      icon: c.icon,
      color: c.color,
      type: c.type,
      budget: c.budget ? Number(c.budget.amount.toString()) : null,
      spentThisMonth,
    };
  });
}

// --- mutations ---

export const createCategory = mutation(async ({ userId }, input: unknown) => {
  const data = categorySchema.parse(input);
  await prisma.category.create({ data: { userId, ...data } }).catch(onDuplicateName);
});

export const updateCategory = mutation(async ({ userId }, id: string, input: unknown) => {
  const data = categorySchema.parse(input);

  const result = await prisma.category
    .updateMany({ where: { id, userId }, data })
    .catch(onDuplicateName);
  if (result.count === 0) throw new UserError("Categoria não encontrada");
});

export const deleteCategory = mutation(async ({ userId }, id: string) => {
  // Bloqueia exclusão se houver lançamentos/mensalidades usando a categoria
  const [txCount, feeCount] = await Promise.all([
    prisma.transaction.count({ where: { userId, categoryId: id } }),
    prisma.monthlyFees.count({ where: { userId, categoryId: id } }),
  ]);
  if (txCount > 0 || feeCount > 0) {
    throw new UserError(
      "Não é possível excluir: existem lançamentos ou mensalidades usando essa categoria.",
    );
  }

  const result = await prisma.category.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new UserError("Categoria não encontrada");
});
