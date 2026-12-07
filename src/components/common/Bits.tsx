import { ReactNode } from "react";

export function PageHeader({ index, title, subtitle, actions }: { index?: string; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 pb-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {index && <div className="mb-1.5 text-xs text-muted-foreground">{index}</div>}
        <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground">{title}</h1>
        {subtitle && <p className="mt-2 max-w-xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Meter({ value, tone = "primary" }: { value: number; tone?: "primary" | "accent" }) {
  const color = tone === "accent" ? "var(--accent)" : "var(--primary)";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/60">
      <div className="h-full rounded-full transition-all" style={{ width: `${value}%`, background: color }} />
    </div>
  );
}

export function Mono({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`font-mono text-xs text-muted-foreground ${className}`}>{children}</span>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-lg border border-border bg-card ${className}`}>{children}</div>;
}

/** Shown on screens whose data is illustrative and not yet connected to the database. */
export function SampleNotice({ children }: { children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-secondary px-5 py-3 text-sm text-muted-foreground">
      <span className="font-medium text-foreground">Sample data.</span> {children ?? "This screen shows illustrative content and is not yet connected to your records."}
    </div>
  );
}

export function Empty({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
      <p className="text-sm">{title}</p>
      {hint && <p className="max-w-sm text-xs text-muted-foreground">{hint}</p>}
      {children}
    </div>
  );
}
