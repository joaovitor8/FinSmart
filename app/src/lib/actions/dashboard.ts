"use server";

import { prisma } from "@/src/lib/prisma";
import { requireUserId } from "@/src/lib/auth-server";
import { currentMonthTotals } from "@/src/lib/category";
import type {
  CategoryWithBudgetDTO,
  GoalDTO,
  TransactionDTO,
} from "@/src/lib/types";

// Gasto por categoria no mês (com cor/ícone para o gráfico)
export type CategorySpentDTO = {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  total: number;
};

export type DashboardData = {
  kpis: {
    income: number;
    expense: number;
    balance: number;
    monthlyFeesTotal: number;
  };
  byCategory: CategorySpentDTO[];
  recentTransactions: TransactionDTO[];
  goals: GoalDTO[];
  budgets: CategoryWithBudgetDTO[]; // só categorias com budget definido
};

// Carrega tudo que o dashboard precisa em paralelo.
export async function getDashboardData(): Promise<DashboardData> {
  const userId = await requireUserId();

  const [totals, recent, goals, fees, categories] = await Promise.all([
    currentMonthTotals(userId),
    prisma.transaction.findMany({
      where: { userId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 5,
      include: { category: true },
    }),
    prisma.goal.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
    prisma.monthlyFees.findMany({ where: { userId } }),
    prisma.category.findMany({
      where: { userId },
      include: { budget: true },
    }),
  ]);

  // --- KPIs do mês ---
  let income = 0;
  let expense = 0;
  for (const { spent, received } of totals.values()) {
    income += received;
    expense += spent;
  }

  // --- Total mensal das mensalidades (Anual / 12 para diluir) ---
  let monthlyFeesTotal = 0;
  for (const f of fees) {
    const amount = Number(f.amount.toString());
    monthlyFeesTotal += f.frequency === "Anual" ? amount / 12 : amount;
  }

  // --- Gastos por categoria (precisa de cor/ícone vindos da categoria) ---
  const byCategory: CategorySpentDTO[] = categories
    .map((c) => ({
      categoryId: c.id,
      name: c.name,
      color: c.color,
      icon: c.icon,
      total: totals.get(c.id)?.spent ?? 0,
    }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);

  // --- Últimas transações ---
  const recentTransactions: TransactionDTO[] = recent.map((t) => ({
    id: t.id,
    type: t.type,
    amount: Number(t.amount.toString()),
    description: t.description,
    category: {
      id: t.category.id,
      name: t.category.name,
      icon: t.category.icon,
      color: t.category.color,
      type: t.category.type,
    },
    date: t.date.toISOString(),
  }));

  // --- Metas ---
  const goalsDTO: GoalDTO[] = goals.map((g) => ({
    id: g.id,
    name: g.name,
    target: Number(g.target.toString()),
    current: Number(g.current.toString()),
    icon: g.icon,
    color: g.color,
  }));

  // --- Orçamentos (só categorias com budget) com progresso do mês ---
  const budgets: CategoryWithBudgetDTO[] = categories
    .filter((c) => c.budget !== null && c.type !== "INCOME")
    .map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      color: c.color,
      type: c.type,
      budget: c.budget ? Number(c.budget.amount.toString()) : null,
      spentThisMonth: totals.get(c.id)?.spent ?? 0,
    }))
    .sort((a, b) => {
      const pa = a.budget ? a.spentThisMonth / a.budget : 0;
      const pb = b.budget ? b.spentThisMonth / b.budget : 0;
      return pb - pa;
    });

  return {
    kpis: { income, expense, balance: income - expense, monthlyFeesTotal },
    byCategory,
    recentTransactions,
    goals: goalsDTO,
    budgets,
  };
}
