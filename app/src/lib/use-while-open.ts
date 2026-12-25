import { useState } from "react";

// Enquanto o painel está aberto devolve o valor atual. Ao fechar, segura o último:
// quem chamou já limpou o alvo, mas o conteúdo segue na tela durante a animação de saída.
export function useWhileOpen<T>(open: boolean, value: T): T {
  const [last, setLast] = useState(value);
  if (open && !Object.is(last, value)) setLast(value);
  return open ? value : last;
}
