import Link from "next/link";

import { Button } from "@/src/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold text-foreground">Página não encontrada</h1>
      <p className="text-sm text-muted-foreground">O endereço não existe ou mudou de lugar.</p>
      <Button asChild variant="outline">
        <Link href="/main/dashboard">Ir para o Dashboard</Link>
      </Button>
    </div>
  );
}
