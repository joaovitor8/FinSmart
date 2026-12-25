import assert from "node:assert/strict";
import { test } from "node:test";

import { csvEscape, decodeCsv, MAX_IMPORT_ROWS, parseCsv, suggestCategory } from "@/src/lib/csv";
import { currentMonthLabel, monthsRange, periodRange, todayInput } from "@/src/lib/period";
import { changePasswordSchema, registerSchema, transactionSchema } from "@/src/lib/schemas";

const day = (d: Date) => d.toISOString().slice(0, 10);

test("CSV: extrato brasileiro com linhas antes do cabeçalho", () => {
  const { rows, warnings } = parseCsv(
    [
      "Extrato Conta Corrente",
      "Período;01/12/2026 a 31/12/2026",
      "",
      "Data Lançamento;Histórico;Valor;Saldo",
      '05/12/2026;"PIX ; ALUGUEL";-1.234,56;0,00',
      "06/12/26;Salário;5.000;0,00",
      "31/02/2026;Data que não existe;-10,00;0,00",
    ].join("\r\n"),
  );
  assert.deepEqual(rows, [
    { date: "2026-12-05", description: "PIX ; ALUGUEL", amount: 1234.56, type: "EXPENSE" },
    { date: "2026-12-06", description: "Salário", amount: 5000, type: "INCOME" },
  ]);
  assert.equal(warnings.length, 1);
});

test("CSV: na fatura do Nubank, compra positiva é saída", () => {
  const { rows } = parseCsv("date,title,amount\n2026-12-01,Mercado,50.10\n2026-12-02,Estorno,-20\n");
  assert.deepEqual(rows.map((r) => [r.amount, r.type]), [[50.1, "EXPENSE"], [20, "INCOME"]]);
});

test("CSV: arquivo em Windows-1252 e limite de linhas", () => {
  const bytes = Uint8Array.from(Buffer.from("Descrição", "latin1"));
  assert.equal(decodeCsv(bytes.buffer), "Descrição");

  const { rows, warnings } = parseCsv(
    "data;descricao;valor\n" + "01/12/2026;Café;-5,00\n".repeat(MAX_IMPORT_ROWS + 5),
  );
  assert.equal(rows.length, MAX_IMPORT_ROWS);
  assert.match(warnings[0], /mais de 1000/);
});

test("CSV: célula exportada não vira fórmula e volta igual na importação", () => {
  const description = '=HYPERLINK("http://x";"y")';
  assert.ok(csvEscape(description).startsWith(`"'=`));
  const { rows } = parseCsv(`Data;Descrição;Valor\n2026-12-01;${csvEscape(description)};-1,00`);
  assert.equal(rows[0].description, description);
});

test("sugestão de categoria compara palavra inteira", () => {
  const categories = ["Alimentação", "Transporte", "Compras", "Outros"].map((name) => ({
    id: name,
    name,
    type: "EXPENSE" as const,
  }));
  const suggest = (d: string) => suggestCategory(d, "EXPENSE", categories);
  assert.equal(suggest("UBER TRIP"), "Transporte");
  assert.equal(suggest("Uber Eats"), "Alimentação");
  assert.equal(suggest("Mercado Livre"), "Compras");
  assert.equal(suggest("Sem pista"), "Outros");
});

test("datas: às 22h do último dia do mês no Brasil o mês ainda não virou", () => {
  const now = new Date("2027-01-01T01:00:00Z"); // 31/12/2026 22h em Brasília
  assert.equal(todayInput(now), "2026-12-31");
  assert.equal(currentMonthLabel(now), "Dezembro de 2026");
  assert.deepEqual(Object.values(monthsRange(1, now)).map(day), ["2026-12-01", "2027-01-01"]);
  assert.deepEqual(Object.values(monthsRange(3, now)).map(day), ["2026-10-01", "2027-01-01"]);
});

test("filtro de período inclui hoje e respeita a virada do ano", () => {
  const now = new Date("2026-01-15T15:00:00Z");
  const inside = (period: Parameters<typeof periodRange>[0], date: string) => {
    const range = periodRange(period, now)!;
    const d = new Date(`${date}T12:00:00Z`);
    return d >= range.start && d < range.end;
  };
  assert.equal(periodRange("all", now), null);
  assert.ok(inside("30d", "2026-01-15") && inside("30d", "2025-12-17"));
  assert.ok(!inside("30d", "2025-12-16") && !inside("30d", "2026-01-16"));
  assert.ok(inside("lastMonth", "2025-12-31") && !inside("lastMonth", "2026-01-01"));
});

test("schemas: valor, data e senha", () => {
  const tx = {
    type: "EXPENSE",
    amount: "10.50",
    description: " Café ",
    categoryId: "8c0b1f0e-6a57-4d4b-9d8e-0d3b8f6f2a11",
    date: "2026-12-24",
  };
  const parsed = transactionSchema.parse(tx);
  assert.equal(parsed.amount, 10.5);
  assert.equal(parsed.description, "Café");
  for (const bad of [{ amount: "" }, { amount: "0" }, { amount: 1e10 }, { date: "2026-02-31" }]) {
    assert.equal(transactionSchema.safeParse({ ...tx, ...bad }).success, false, JSON.stringify(bad));
  }

  const register = (password: string) =>
    registerSchema.safeParse({ name: "Ana", email: "ana.lima@ex.com", password }).success;
  assert.ok(register("Trocar-Cavalo-77"));
  assert.ok(!register("Senha123") && !register("xx-ana.lima-xx"));
  assert.ok(!register("é".repeat(37))); // 74 bytes: o bcrypt ignoraria o final

  assert.ok(
    !changePasswordSchema.safeParse({
      currentPassword: "Trocar-Cavalo-77",
      newPassword: "Trocar-Cavalo-77",
      confirmPassword: "Trocar-Cavalo-77",
    }).success,
  );
});
