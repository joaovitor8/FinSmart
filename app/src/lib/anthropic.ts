// Cliente Anthropic compartilhado (server-only).
import "server-only";
import Anthropic from "@anthropic-ai/sdk";

import { UserError } from "@/src/lib/action";

let cached: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (cached) return cached;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new UserError(
      "Mentor IA não configurado neste servidor (falta a variável ANTHROPIC_API_KEY).",
    );
  }
  cached = new Anthropic({ apiKey });
  return cached;
}

// Modelo padrão do mentor. Pode ser sobrescrito por env.
export const MENTOR_MODEL = process.env.CLAUDE_MODEL ?? "claude-opus-4-7";
