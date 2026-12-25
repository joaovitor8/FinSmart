"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

function Notice() {
  const params = useSearchParams();
  const verified = params.get("verified");
  const expired = params.has("expired");

  useEffect(() => {
    // O id evita o aviso duplicado se o efeito rodar de novo
    const options = { id: "auth-notice" };
    if (verified === "ok") toast.success("Email verificado!", options);
    else if (verified === "expired") {
      toast.error("Link expirado ou já usado. Peça outro em Configurações.", options);
    } else if (verified === "invalid") toast.error("Link inválido.", options);
    else if (expired) toast.info("Sua sessão terminou. Entre novamente.", options);
  }, [verified, expired]);

  return null;
}

// Mostra o resultado que veio na URL: verificação de email ou sessão encerrada.
export function AuthNotice() {
  return (
    <Suspense fallback={null}>
      <Notice />
    </Suspense>
  );
}
