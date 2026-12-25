type Props = {
  label: string;
  value: string;
  icon: React.ReactNode;
  accent?: string;
};

// Card de indicador do topo do dashboard e dos relatórios.
export function Kpi({ label, value, icon, accent = "text-foreground" }: Props) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 min-w-0">
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary">
          {icon}
        </div>
      </div>
      <p
        title={value}
        className={`text-base sm:text-xl 2xl:text-2xl font-bold font-mono tracking-tight truncate ${accent}`}
      >
        {value}
      </p>
    </div>
  );
}
