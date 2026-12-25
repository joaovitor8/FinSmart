// Aparência comum dos gráficos (Recharts). As cores vêm das variáveis do tema,
// então acompanham o modo claro e o escuro.
export const chartGrid = {
  strokeDasharray: "3 3",
  stroke: "var(--color-border)",
  vertical: false,
};

export const chartAxis = {
  stroke: "var(--color-muted-foreground)",
  tick: { fontSize: 11 },
  tickLine: false,
  axisLine: false,
};

export const chartTooltip = {
  contentStyle: {
    backgroundColor: "var(--color-popover)",
    border: "1px solid var(--color-border)",
    borderRadius: 8,
    fontSize: 12,
  },
  labelStyle: { color: "var(--color-popover-foreground)" },
  itemStyle: { color: "var(--color-popover-foreground)" },
};

const compact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

// Rótulo curto do eixo: "R$ 150", "R$ 1,5 mil".
export const formatAxisCurrency = (value: number) => compact.format(value);
