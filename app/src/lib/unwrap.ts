export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

// Devolve o dado de uma action ou lança a mensagem de erro dela.
export async function unwrap<T>(result: Promise<ActionResult<T>>): Promise<T> {
  // Rejeição aqui é transporte (sem rede, servidor fora do ar), não erro da action
  const r = await result.catch((cause) => {
    throw new Error("Não foi possível falar com o servidor. Tente de novo.", { cause });
  });
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
