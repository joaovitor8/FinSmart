"use server";

import Anthropic from "@anthropic-ai/sdk";

import { prisma } from "@/src/lib/prisma";
import { UserError, userAction } from "@/src/lib/action";
import { getAnthropic, MENTOR_MODEL } from "@/src/lib/anthropic";
import { currentMonthTotals } from "@/src/lib/category";
import { formatCurrency as brl } from "@/src/lib/format";
import { currentMonthLabel } from "@/src/lib/period";
import { rateLimit } from "@/src/lib/ratelimit";
import { askMentorSchema } from "@/src/lib/schemas";

export type MentorMessage = {
  role: "user" | "assistant";
  content: string;
};

// Teto de tamanho da resposta. Cabe uma análise longa sem cortar no meio.
const MAX_TOKENS = 4096;

// Gera um resumo financeiro estruturado em texto para o LLM
async function buildFinancialContext(userId: string): Promise<string> {
  const [user, totals, fees, goals, categories] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    currentMonthTotals(userId),
    prisma.monthlyFees.findMany({ where: { userId } }),
    prisma.goal.findMany({ where: { userId } }),
    prisma.category.findMany({
      where: { userId },
      include: { budget: true },
    }),
  ]);

  let income = 0;
  let expense = 0;
  for (const { spent, received } of totals.values()) {
    income += received;
    expense += spent;
  }
  const balance = income - expense;

  let monthlyFeesTotal = 0;
  for (const f of fees) {
    const amount = Number(f.amount.toString());
    monthlyFeesTotal += f.frequency === "Anual" ? amount / 12 : amount;
  }

  const topExpenses = categories
    .map((c) => ({ name: c.name, total: totals.get(c.id)?.spent ?? 0 }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map((c) => `- ${c.name}: ${brl(c.total)}`)
    .join("\n");

  const budgetsLines = categories
    .filter((c) => c.budget && c.type !== "INCOME")
    .map((c) => {
      const budget = Number(c.budget!.amount.toString());
      const spent = totals.get(c.id)?.spent ?? 0;
      const pct = budget > 0 ? Math.round((spent / budget) * 100) : 0;
      return `- ${c.name}: ${brl(spent)} de ${brl(budget)} (${pct}%)`;
    })
    .join("\n");

  const goalsLines = goals
    .map((g) => {
      const t = Number(g.target.toString());
      const c = Number(g.current.toString());
      const pct = t > 0 ? Math.round((c / t) * 100) : 0;
      return `- ${g.name}: ${brl(c)} de ${brl(t)} (${pct}%)`;
    })
    .join("\n");

  return [
    `# Resumo financeiro de ${user?.name ?? "usuário"} — ${currentMonthLabel()}`,
    "",
    `## KPIs do mês`,
    `- Entradas: ${brl(income)}`,
    `- Saídas: ${brl(expense)}`,
    `- Saldo: ${brl(balance)}`,
    `- Mensalidades fixas (rateadas/mês): ${brl(monthlyFeesTotal)}`,
    "",
    `## Top categorias de saída no mês`,
    topExpenses || "- (sem saídas registradas)",
    "",
    `## Orçamentos definidos`,
    budgetsLines || "- (sem orçamentos configurados)",
    "",
    `## Metas`,
    goalsLines || "- (sem metas cadastradas)",
  ].join("\n");
}

const SYSTEM_PROMPT = `Você é o "Mentor FinSmart", um conselheiro financeiro pessoal em português do Brasil.

Seu papel:
- Analisar a situação financeira do usuário (resumo enviado no contexto) e responder dúvidas com clareza e empatia.
- Dar conselhos práticos, com números, baseados nos dados reais — não invente valores.
- Quando indicar oportunidades, seja específico: aponte a categoria, o valor e o impacto.
- Se o usuário pedir algo fora de finanças pessoais, recuse educadamente e redirecione.

Estilo:
- Direto, em PT-BR, tom amigável e profissional.
- Use formatação Markdown leve (negrito, listas curtas) quando ajudar a leitura.
- Não use emojis em excesso. No máximo 1 ou 2 quando fizer sentido.
- Respostas curtas para perguntas simples; aprofunde só quando for útil.
- Evite jargão. Se usar termo técnico, explique em uma frase.

Limites:
- Você não tem acesso a dados além do contexto fornecido — se faltar informação, peça ao usuário.
- Não dê recomendações de produtos financeiros específicos (corretoras, bancos, fundos com nome).
- Não invente valores nem garanta retornos.`;

// Action principal: recebe histórico + nova mensagem, retorna resposta do mentor.
export const askMentor = userAction(
  async ({ userId }, history: MentorMessage[], userMessage: string): Promise<{ reply: string }> => {
  // Anti abuso de custo: dois limites em série.
  // - Por minuto: barra rajadas (UX: usuário digitou rápido demais).
  // - Por dia: barra acúmulo lento de gastos. O Opus 4.7 custa US$ 5 (entrada) e
  //   US$ 25 (saída) por milhão de tokens: com MAX_TOKENS de saída, 100 perguntas
  //   custam no máximo ~US$ 10 por usuário/dia, mais a entrada. Ajuste ao orçamento.
  const perMinute = await rateLimit(`mentor:${userId}`, 10, 60_000);
  if (!perMinute.success) {
    throw new UserError(
      `Você enviou muitas perguntas em pouco tempo. Aguarde ${perMinute.retryAfterSeconds}s e tente novamente.`,
    );
  }
  const perDay = await rateLimit(`mentor-day:${userId}`, 100, 24 * 60 * 60_000);
  if (!perDay.success) {
    throw new UserError(
      "Você atingiu o limite diário de perguntas ao Mentor. Tente novamente amanhã.",
    );
  }

  // Valida tamanho da pergunta e do histórico — evita prompt-bomb na API
  const parsed = askMentorSchema.parse({ history, userMessage });

  const client = getAnthropic();

  const finance = await buildFinancialContext(userId);

  // Monta as mensagens: histórico do chat + a nova pergunta
  const messages: Anthropic.MessageParam[] = [
    ...parsed.history.map<Anthropic.MessageParam>((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: parsed.userMessage },
  ];

  const request = client.messages.create({
    model: MENTOR_MODEL,
    max_tokens: MAX_TOKENS,
    system: [
      { type: "text", text: SYSTEM_PROMPT },
      // Contexto financeiro vai como um segundo bloco para deixar claro que é dado dinâmico
      { type: "text", text: `\nContexto atual do usuário:\n\n${finance}` },
    ],
    messages,
  });
  const response = await request.catch((err) => {
    if (!(err instanceof Anthropic.APIError)) throw err;
    console.error("Erro na API da Anthropic:", err);
    throw new UserError("O Mentor está indisponível agora. Tente de novo em instantes.");
  });

  if (response.stop_reason === "refusal") {
    throw new UserError("O Mentor não pode responder a essa pergunta. Tente reformular.");
  }

  // Extrai texto da resposta
  const reply = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  if (!reply) {
    throw new UserError("Não consegui gerar uma resposta agora. Tente reformular sua pergunta.");
  }
  const cut = response.stop_reason === "max_tokens";
  return { reply: cut ? `${reply}…\n\n(Resposta cortada pelo limite de tamanho.)` : reply };
  },
);
