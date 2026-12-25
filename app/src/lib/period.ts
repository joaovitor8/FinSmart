// Datas "de calendário" do app. Os lançamentos são gravados ao meio-dia UTC do dia
// escolhido, então os limites de mês ficam em UTC — mas "hoje" é o dia no Brasil:
// às 22h do dia 31 em Brasília, em UTC já é o mês seguinte.
import { dateInputToUTC } from "@/src/lib/format";

const TIME_ZONE = "America/Sao_Paulo";
const DAY_MS = 86_400_000;

// Data de hoje em Brasília, "YYYY-MM-DD" (o locale sv-SE formata em ISO).
export function todayInput(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format(now);
}

// Intervalo [start, end) dos últimos `months` meses, incluindo o corrente.
export function monthsRange(months = 1, now: Date = new Date()): { start: Date; end: Date } {
  const [year, month] = todayInput(now).split("-").map(Number);
  return {
    start: new Date(Date.UTC(year, month - months, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

// "Dezembro de 2026"
export function currentMonthLabel(now: Date = new Date()): string {
  return now
    .toLocaleString("pt-BR", { month: "long", year: "numeric", timeZone: TIME_ZONE })
    .replace(/^./, (c) => c.toUpperCase());
}

export type Period = "all" | "30d" | "90d" | "thisMonth" | "lastMonth" | "thisYear";

// Intervalo [start, end) de um filtro de período. null = sem limite.
export function periodRange(
  period: Period,
  now: Date = new Date(),
): { start: Date; end: Date } | null {
  const today = dateInputToUTC(todayInput(now));
  const lastDays = (days: number) => ({
    start: new Date(today.getTime() - (days - 0.5) * DAY_MS),
    end: new Date(today.getTime() + 0.5 * DAY_MS),
  });

  switch (period) {
    case "30d":
      return lastDays(30);
    case "90d":
      return lastDays(90);
    case "thisMonth":
      return monthsRange(1, now);
    case "lastMonth": {
      const { start } = monthsRange(2, now);
      return { start, end: monthsRange(1, now).start };
    }
    case "thisYear": {
      const year = today.getUTCFullYear();
      return { start: new Date(Date.UTC(year, 0, 1)), end: new Date(Date.UTC(year + 1, 0, 1)) };
    }
    default:
      return null;
  }
}
