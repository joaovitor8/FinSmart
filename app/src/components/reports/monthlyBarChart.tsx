"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { chartAxis, chartGrid, chartTooltip, formatAxisCurrency } from "@/src/lib/chart";
import { formatCurrency } from "@/src/lib/format";
import type { MonthlyPoint } from "@/src/lib/actions/reports";

// Comparativo mensal de entradas vs saídas (barras lado a lado)
export function MonthlyBarChart({ data }: { data: MonthlyPoint[] }) {
  if (data.every((d) => d.income === 0 && d.expense === 0)) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        Sem lançamentos no período
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid {...chartGrid} />
        <XAxis dataKey="monthLabel" {...chartAxis} />
        <YAxis {...chartAxis} width="auto" tickFormatter={formatAxisCurrency} />
        <Tooltip
          {...chartTooltip}
          formatter={(value, name) => [formatCurrency(Number(value)), String(name)]}
          cursor={{ fill: "var(--color-muted)", opacity: 0.5 }}
        />
        <Legend
          wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
          iconType="circle"
          iconSize={8}
          formatter={(name) => <span className="text-muted-foreground">{name}</span>}
        />
        <Bar dataKey="income" name="Entradas" fill="#34d399" radius={[4, 4, 0, 0]} />
        <Bar dataKey="expense" name="Saídas" fill="#fb7185" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
