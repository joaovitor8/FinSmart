import { Button } from "@/src/components/ui/button";

type Props = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  summary: string;
};

// Anterior / Próximo das tabelas. Some quando tudo cabe em uma página.
export function Pager({ page, totalPages, onChange, summary }: Props) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Paginação"
      className="flex items-center justify-between border-t border-border px-4 py-3"
    >
      <p className="text-xs text-muted-foreground">{summary}</p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange(page - 1)}
          disabled={page === 1}
          className="h-8 border-border bg-card text-foreground"
        >
          Anterior
        </Button>
        <span className="text-xs text-muted-foreground px-2 whitespace-nowrap" aria-live="polite">
          {page} de {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange(page + 1)}
          disabled={page === totalPages}
          className="h-8 border-border bg-card text-foreground"
        >
          Próximo
        </Button>
      </div>
    </nav>
  );
}
