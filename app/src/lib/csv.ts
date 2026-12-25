// Leitura de CSV de extrato bancário (Nubank, Itaú, Inter, BB, etc) e escape do CSV exportado.
// Tolerante: detecta separador, cabeçalhos comuns em PT-BR/EN e formatos de data.
import { isRealDate } from "@/src/lib/format";

// Teto por importação (o schema da action usa o mesmo número).
export const MAX_IMPORT_ROWS = 1000;

export type ParsedRow = {
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // sempre positivo
  type: "INCOME" | "EXPENSE"; // inferido pelo sinal original
};

export type ParseResult = {
  rows: ParsedRow[];
  warnings: string[];
};

// Bancos brasileiros ainda exportam em Windows-1252; lido como UTF-8, "Descrição"
// viraria "Descri��o" e a coluna não seria reconhecida.
export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// Escapa uma célula do CSV exportado.
// CWE-1236: Excel/Sheets executam como fórmula células que começam com =, +, -, @,
// TAB ou CR. O ' na frente neutraliza; o parseCsv o remove na volta.
export function csvEscape(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

// Quebra o texto em linhas e células. Aspas só abrem no início da célula, para um
// `TV 32"` solto no extrato não engolir o resto do arquivo.
function splitCsv(text: string, sep: string): string[][] {
  const table: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch !== '"') cur += ch;
      else if (text[i + 1] === '"') cur += text[++i];
      else inQuotes = false;
    } else if (ch === '"' && cur.trim() === "") {
      inQuotes = true;
      cur = "";
    } else if (ch === sep) {
      row.push(cur.trim());
      cur = "";
    } else if (ch === "\n") {
      table.push([...row, cur.trim()]);
      row = [];
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur || row.length > 0) table.push([...row, cur.trim()]);
  return table;
}

// Normaliza texto: lowercase + sem acentos + sem espaços extras
function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

// Cabeçalhos comuns -> nosso campo, em ordem de preferência.
const DATE_HEADERS = [
  "data", "date", "data lancamento", "data de lancamento", "data movimento",
  "data da transacao", "data da compra",
];
const DESC_HEADERS = [
  "descricao", "description", "titulo", "title", "historico", "lancamento",
  "estabelecimento", "memo", "categoria",
];
const AMOUNT_HEADERS = ["valor", "amount", "value", "valor (r$)", "montante", "quantia"];
const TYPE_HEADERS = ["tipo", "type"]; // alguns extratos têm coluna de tipo

function findColumn(headers: string[], names: string[]): number {
  const name = names.find((n) => headers.includes(n));
  return name === undefined ? -1 : headers.indexOf(name);
}

// Aceita YYYY-MM-DD (com ou sem hora), DD/MM/YYYY e DD/MM/YY (com / ou -).
function parseDate(raw: string): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?!\d)/.exec(raw);
  const br = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?!\d)/.exec(raw);
  let date: string;
  if (iso) date = iso[0];
  else if (br) {
    const year = br[3].length === 2 ? `20${br[3]}` : br[3];
    date = `${year}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}`;
  } else return null;
  return isRealDate(date) ? date : null;
}

// "1.234,56" → 1234.56 | "1,234.56" → 1234.56 | "1.234" → 1234 | "-50,00" → -50
function parseAmount(raw: string): number | null {
  let v = raw.replace(/[R$\s]/g, "");
  if (/^[+-]?[1-9]\d{0,2}([.,])\d{3}(\1\d{3})*$/.test(v)) {
    // Só grupos de três dígitos: o separador é de milhar
    v = v.replace(/[.,]/g, "");
  } else if (v.lastIndexOf(",") > v.lastIndexOf(".")) {
    // Senão, o último símbolo é o decimal
    v = v.replace(/\./g, "").replace(",", ".");
  } else {
    v = v.replace(/,/g, "");
  }
  if (!/^[+-]?\d+(\.\d*)?$/.test(v)) return null;
  return Math.round(Number(v) * 100) / 100;
}

const INCOME_WORDS = ["credito", "credit", "c", "entrada", "income", "receita"];
const EXPENSE_WORDS = ["debito", "debit", "d", "saida", "expense", "despesa"];

// Faz o parse principal
export function parseCsv(text: string): ParseResult {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!clean.trim()) return { rows: [], warnings: ["Arquivo vazio"] };

  // Vários bancos põem linhas de conta/período antes do cabeçalho: ele é a primeira
  // linha que tem data, descrição e valor.
  for (const sep of [";", ",", "\t"]) {
    const table = splitCsv(clean, sep);
    for (let i = 0; i < Math.min(table.length, 30); i++) {
      const headers = table[i].map(norm);
      const columns = {
        date: findColumn(headers, DATE_HEADERS),
        description: findColumn(headers, DESC_HEADERS),
        amount: findColumn(headers, AMOUNT_HEADERS),
        type: findColumn(headers, TYPE_HEADERS),
      };
      if (columns.date === -1 || columns.description === -1 || columns.amount === -1) continue;
      // Fatura de cartão do Nubank (date,title,amount): compra vem positiva
      const isCardBill = headers.includes("title") && headers.includes("amount");
      return readRows(table, i + 1, columns, isCardBill);
    }
  }
  return {
    rows: [],
    warnings: ["Não encontrei as colunas de data, descrição e valor no arquivo"],
  };
}

function readRows(
  table: string[][],
  firstRow: number,
  columns: { date: number; description: number; amount: number; type: number },
  isCardBill: boolean,
): ParseResult {
  const rows: ParsedRow[] = [];
  const warnings: string[] = [];
  if (isCardBill) {
    warnings.push("Fatura de cartão: valores positivos entraram como saída");
  }

  for (let i = firstRow; i < table.length; i++) {
    const cells = table[i];
    if (cells.every((c) => c === "")) continue;

    const date = parseDate(cells[columns.date] ?? "");
    const description = (cells[columns.description] ?? "")
      .replace(/^'(?=[=+\-@])/, "") // ver csvEscape
      .replace(/\s+/g, " ")
      .slice(0, 200);
    const value = parseAmount(cells[columns.amount] ?? "");

    if (!date || !description || !value || Math.abs(value) > 9_999_999_999.99) {
      warnings.push(`Linha ${i + 1} ignorada (dados inválidos)`);
      continue;
    }
    if (rows.length === MAX_IMPORT_ROWS) {
      warnings.unshift(
        `O arquivo tem mais de ${MAX_IMPORT_ROWS} lançamentos: só os ${MAX_IMPORT_ROWS} primeiros foram lidos`,
      );
      break;
    }

    // Tipo: usa coluna se existir, senão infere pelo sinal
    const word = norm(cells[columns.type] ?? "");
    let isIncome = isCardBill ? value < 0 : value > 0;
    if (INCOME_WORDS.includes(word)) isIncome = true;
    else if (EXPENSE_WORDS.includes(word)) isIncome = false;

    rows.push({
      date,
      description,
      amount: Math.abs(value),
      type: isIncome ? "INCOME" : "EXPENSE",
    });
  }

  return { rows, warnings };
}

// --- Auto-categorização por palavras-chave ---
// Cada categoria padrão tem um conjunto de keywords, comparadas por palavra inteira
// (aceitando plural) e sem acento.
const KEYWORDS: Record<string, string[]> = {
  Alimentação: [
    "ifood", "uber eats", "rappi", "restaurante", "lanchonete", "padaria",
    "mercado", "supermercado", "carrefour", "atacadao", "pao de acucar", "extra",
    "acai", "pizza", "hamburguer", "burger", "comida",
  ],
  Transporte: [
    "uber", "99app", "99pop", "99 tecnologia", "cabify", "taxi", "metro", "onibus",
    "combustivel", "posto", "gasolina", "etanol", "estacionamento",
    "shell", "ipiranga", "pedagio",
  ],
  Moradia: [
    "aluguel", "condominio", "luz", "energia", "agua",
    "gas", "enel", "cemig", "sabesp", "iptu",
  ],
  Saúde: [
    "farmacia", "drogaria", "droga", "raia", "drogasil",
    "hospital", "clinica", "consulta", "medico", "dentista",
    "plano de saude", "unimed",
  ],
  Educação: [
    "curso", "escola", "faculdade", "universidade", "udemy", "alura", "coursera",
    "livro", "amazon livro",
  ],
  Lazer: [
    "cinema", "ingresso", "show", "evento", "spotify", "deezer", "youtube",
    "games", "playstation", "xbox", "steam",
  ],
  Compras: [
    "amazon", "mercado livre", "shopee", "magazine", "magalu", "americanas",
    "shopping", "loja", "renner", "zara",
  ],
  Streaming: [
    "netflix", "prime video", "disney", "hbo", "max", "globoplay", "apple tv",
    "paramount",
  ],
  Internet: ["vivo fibra", "claro net", "oi fibra", "tim live", "internet"],
  Academia: ["academia", "smart fit", "smartfit", "bio ritmo", "bluefit"],
  Salário: ["salario", "pagamento empresa", "folha"],
  Investimento: ["dividendos", "rendimento", "aplicacao", "tesouro"],
};

function hasWord(text: string, word: string): boolean {
  return new RegExp(`(?<![a-z0-9])${word}(s|es)?(?![a-z])`).test(text);
}

// Tenta achar a categoria mais provável entre as do usuário (retorna o ID).
export function suggestCategory(
  description: string,
  type: "INCOME" | "EXPENSE",
  categories: { id: string; name: string; type: "INCOME" | "EXPENSE" | "BOTH" }[],
): string | null {
  const desc = norm(description);
  const compatible = categories.filter((c) => c.type === "BOTH" || c.type === type);

  // 1) A keyword mais longa vence: "mercado livre" é Compras, não Alimentação
  let best: { id: string; length: number } | null = null;
  for (const [name, keywords] of Object.entries(KEYWORDS)) {
    const category = compatible.find((c) => norm(c.name) === norm(name));
    if (!category) continue;
    for (const kw of keywords) {
      if (kw.length > (best?.length ?? 0) && hasWord(desc, kw)) {
        best = { id: category.id, length: kw.length };
      }
    }
  }
  if (best) return best.id;

  // 2) Fallback: "Outros" ou a primeira categoria compatível
  return (compatible.find((c) => norm(c.name) === "outros") ?? compatible[0])?.id ?? null;
}
