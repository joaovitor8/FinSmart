"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";

import { Button } from "@/src/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h2 className="text-xl font-bold text-foreground">Algo deu errado</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        Não conseguimos carregar esta página. Seus dados continuam salvos.
      </p>
      <Button onClick={() => retry()} variant="outline">
        <RotateCw />
        Tentar de novo
      </Button>
    </div>
  );
}
