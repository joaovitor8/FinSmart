"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { chartAxis, chartGrid, chartTooltip, formatAxisCurrency } from "@/src/lib/chart";
import { formatCurrency } from "@/src/lib/format";
import type { MonthlyPoint } from "@/src/lib/actions/reports";

// Evolução do saldo mensal (receita - despesa)
export function BalanceLineChart({ data }: { data: MonthlyPoint[] }) {
  if (data.every((d) => d.balance === 0)) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
        Sem saldo registrado no período
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="balanceGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.4} />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid {...chartGrid} />
        <XAxis dataKey="monthLabel" {...chartAxis} />
        <YAxis {...chartAxis} width="auto" tickFormatter={formatAxisCurrency} />
        <Tooltip
          {...chartTooltip}
          formatter={(value) => [formatCurrency(Number(value)), "Saldo"]}
        />
        <Area
          type="monotone"
          dataKey="balance"
          stroke="#38bdf8"
          strokeWidth={2}
          fill="url(#balanceGradient)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
