// Regras de categoria compartilhadas pelas actions.
import "server-only";

import { UserError } from "@/src/lib/action";
import { monthsRange } from "@/src/lib/period";
import { prisma } from "@/src/lib/prisma";

// Garante que a categoria é do usuário e aceita o tipo informado (BOTH aceita os dois).
export async function requireCategory(
  userId: string,
  categoryId: string,
  type: "INCOME" | "EXPENSE",
) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId, type: { in: [type, "BOTH"] } },
    select: { id: true },
  });
  if (!category) throw new UserError("Escolha uma categoria válida para este tipo");
}

// Total recebido e gasto no mês corrente, por categoria.
export async function currentMonthTotals(
  userId: string,
): Promise<Map<string, { spent: number; received: number }>> {
  const { start, end } = monthsRange();
  const rows = await prisma.transaction.groupBy({
    by: ["categoryId", "type"],
    where: { userId, date: { gte: start, lt: end } },
    _sum: { amount: true },
  });

  const totals = new Map<string, { spent: number; received: number }>();
  for (const row of rows) {
    const current = totals.get(row.categoryId) ?? { spent: 0, received: 0 };
    current[row.type === "EXPENSE" ? "spent" : "received"] = Number(row._sum.amount);
    totals.set(row.categoryId, current);
  }
  return totals;
}
