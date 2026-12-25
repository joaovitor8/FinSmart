import Link from "next/link";
import { Bot, Target, TrendingUp, Wallet } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { getSession } from "@/src/lib/auth-server";

export default async function Home() {
  const loggedIn = (await getSession()) !== null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-emerald-500 flex items-center justify-center">
              <Bot className="h-5 w-5 text-background" />
            </div>
            <span className="text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap text-foreground">
              FinSmart <span className="text-emerald-500">AI</span>
            </span>
          </div>

          <nav className="flex items-center sm:gap-4">
            {!loggedIn ? (
              <>
                <Button asChild variant="ghost" className="text-muted-foreground">
                  <Link href="/login">Entrar</Link>
                </Button>
                <Button
                  asChild
                  className="bg-emerald-500 hover:bg-emerald-600 text-background font-bold shadow-[0_0_15px_rgba(16,185,129,0.3)]"
                >
                  <Link href="/register">Começar Grátis</Link>
                </Button>
              </>
            ) : (
              <Button
                asChild
                variant="ghost"
                className="text-emerald-500 hover:text-emerald-400 font-medium"
              >
                <Link href="/main/dashboard">Meu Dashboard</Link>
              </Button>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="container mx-auto flex flex-col items-center justify-center gap-8 py-20 px-4 text-center md:py-32">
          <div className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-sm font-medium text-emerald-500 backdrop-blur-sm">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500 mr-2 animate-pulse" />
            Controle financeiro pessoal, simples e direto
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl max-w-4xl">
            Saiba para onde seu <br className="hidden md:block" />
            <span className="bg-linear-to-r from-emerald-400 to-green-600 bg-clip-text text-transparent">
              dinheiro está indo
            </span>
          </h1>

          <p className="max-w-2xl leading-normal text-muted-foreground sm:text-xl sm:leading-8">
            Registre entradas e saídas, acompanhe assinaturas e veja seu progresso em
            metas — tudo em um lugar só, sem planilha.
          </p>

          <div className="flex flex-col gap-4 sm:flex-row">
            {!loggedIn ? (
              <Button
                asChild
                size="lg"
                className="bg-emerald-500 hover:bg-emerald-600 text-background font-bold text-lg h-12 px-8"
              >
                <Link href="/register">Criar Conta Grátis</Link>
              </Button>
            ) : (
              <Button
                asChild
                size="lg"
                className="bg-emerald-500 hover:bg-emerald-600 text-background font-bold text-lg h-12 px-8"
              >
                <Link href="/main/dashboard">Ir para Dashboard</Link>
              </Button>
            )}
          </div>
        </section>

        <section className="container mx-auto py-20 px-4" id="features">
          <div className="grid gap-8 md:grid-cols-3">
            <Feature
              icon={<Wallet className="h-6 w-6 text-emerald-500" />}
              title="Lançamentos rápidos"
              text="Registre receitas e despesas em segundos. Filtre por mês, busque por descrição e veja seu saldo em tempo real."
            />
            <Feature
              icon={<TrendingUp className="h-6 w-6 text-emerald-500" />}
              title="Assinaturas e contas fixas"
              text="Centralize Netflix, Spotify, internet, aluguel — descubra quanto sai automaticamente todo mês."
            />
            <Feature
              icon={<Target className="h-6 w-6 text-emerald-500" />}
              title="Metas que se cumprem"
              text="Defina um alvo, vá juntando aos poucos e acompanhe o progresso com gráficos claros."
            />
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="container mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-muted-foreground">
            © 2026 FinSmart. Desenvolvido para portfólio.
          </p>
          <div className="flex gap-4">
            <a
              href="https://github.com/joaovitor8"
              target="_blank"
              rel="noreferrer"
              className="text-sm text-muted-foreground hover:text-emerald-500"
            >
              GitHub
            </a>
            <a
              href="https://www.linkedin.com/in/joaovitorezequiel/"
              target="_blank"
              rel="noreferrer"
              className="text-sm text-muted-foreground hover:text-emerald-500"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Feature({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-secondary/30 p-6 hover:border-emerald-500/50 transition-colors duration-300">
      <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-500/10">
        {icon}
      </div>
      <h3 className="mb-2 text-xl font-bold text-foreground">{title}</h3>
      <p className="text-muted-foreground">{text}</p>
    </div>
  );
}
