import { openFile } from "@/lib/cloud";
import { isPrivate, nameFromPath } from "@/lib/media";
import { forwardRef, useEffect, useId, useMemo, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, ChevronsUpDown, MoreHorizontal, FileText, Inbox, Search, Upload, X } from "lucide-react";
import { clsx } from "clsx";
import { COUNTRIES } from "@/lib/countries";
import { twMerge } from "tailwind-merge";

export const cn = (...a: Parameters<typeof clsx>) => twMerge(clsx(a));

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "accent" | "outline" | "secondary" | "ghost" | "danger" | "link" | "navy"; size?: "sm" | "md" | "lg" | "icon" | "icon-sm" };
/** Airbnb style scale. Default 48px (page actions, forms, dialogs), sm 40px (toolbars and card actions), xs 32px (actions inside table rows). Radius 8px, 24px side padding on default. Never mix sizes inside one group. */
export const Button = forwardRef<HTMLButtonElement, BtnProps>(({ variant = "primary", size = "md", className, type = "button", ...p }, ref) => (
  <button ref={ref} type={type} {...p}
    className={cn(
      "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors active:scale-[0.99] disabled:pointer-events-none",
      size === "sm" ? "h-8 gap-2 px-4 text-sm" : size === "icon-sm" ? "size-8 p-0 text-sm" : size === "icon" ? "size-10 p-0 text-sm" : size === "lg" ? "h-12 gap-2 px-6 text-base" : "h-10 gap-2 px-4 text-sm",
      // Primary: solid dark. One per screen, the main action.
      variant === "primary" && "bg-primary text-white hover:bg-primary-hover hover:shadow-md active:bg-[#5A1524] active:shadow-none disabled:bg-[#C9BDAE]",
      variant === "accent" && "bg-coral text-white hover:bg-[#6D1B2C] hover:shadow-md active:bg-[#5A1524] active:shadow-none disabled:bg-[#C9BDAE]",
      variant === "navy" && "bg-card text-foreground hover:bg-background/90",
      // Secondary: outline. Supporting actions next to a primary.
      variant === "outline" && "border border-[#CFC3B3] bg-card text-foreground hover:border-foreground hover:bg-muted active:bg-[#E4DACC] disabled:border-border disabled:text-muted-foreground disabled:opacity-60",
      variant === "secondary" && "bg-muted text-foreground hover:bg-[#E4DACC] active:bg-[#DCD0C0] disabled:text-muted-foreground disabled:opacity-60",
      // Tertiary: text only. Low-emphasis actions such as Cancel.
      variant === "ghost" && "text-foreground hover:bg-[#EFE7DB] active:bg-[#E6DCCD] disabled:text-muted-foreground disabled:opacity-60",
      variant === "danger" && "bg-destructive text-white hover:bg-[#A32F22] active:bg-[#8A271B] disabled:bg-[#C9BDAE]",
      variant === "link" && "h-auto px-1 text-foreground underline-offset-4 hover:underline disabled:text-muted-foreground",
      className,
    )} />
));

const CHEVRON = "select-chevron";
const fieldBase = "w-full rounded-lg border border-input bg-card px-4 text-sm text-foreground placeholder:text-muted-foreground/70 transition-shadow focus:border-foreground focus:outline-none focus:ring-4 focus:ring-foreground/10 disabled:bg-muted disabled:text-muted-foreground aria-[invalid=true]:border-destructive";
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} {...p} className={cn(fieldBase, "h-10 text-base sm:text-sm", className)} />);
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => <textarea ref={ref} rows={3} {...p} className={cn(fieldBase, "min-h-20 py-2 text-base sm:text-sm", className)} />);
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => <select ref={ref} {...p} className={cn(fieldBase, "h-10 select-chevron text-base sm:text-sm", className)} />);

export function Field({ label, hint, error, children, id, className, required }: { label: string; hint?: string; error?: string; children: (a: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => ReactNode; id?: string; className?: string; required?: boolean }) {
  const auto = useId(); const fid = id ?? auto;
  return (
    <div className={cn("space-y-2", className)} data-field={fid}>
      <label htmlFor={fid} className="block text-sm font-medium text-foreground">{label}{required && <span className="text-destructive"> *</span>}</label>
      {children({ id: fid, "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? `${fid}-d` : undefined })}
      {(error || hint) && <p id={`${fid}-d`} className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}>{error ?? hint}</p>}
    </div>
  );
}

export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cn("rounded-2xl border border-border bg-card", className)}>{children}</div>;
}

const tones = {
  green: "bg-success-soft text-success", red: "bg-destructive-soft text-destructive", amber: "bg-warning-soft text-warning",
  blue: "bg-muted text-foreground", grey: "bg-muted text-muted-foreground", outlineGreen: "border border-success/40 bg-card text-success", navy: "bg-foreground text-white",
};
export type Tone = keyof typeof tones;
export const Chip = ({ tone = "grey", children, className }: { tone?: Tone; children: ReactNode; className?: string }) => (
  <span className={cn("inline-flex items-center gap-2 rounded-full px-4 py-1 text-xs font-medium whitespace-nowrap", tones[tone], className)}>{tone !== "outlineGreen" && <i aria-hidden className="size-2 shrink-0 rounded-full bg-current" />}{children}</span>
);

export function Checkbox({ checked, onChange, label, disabled, id }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; disabled?: boolean; id?: string }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-2 text-sm", disabled && "cursor-not-allowed opacity-50")} onClick={(e) => e.stopPropagation()}>
      <input id={id} type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-md border-2 border-input bg-card transition-colors peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:ring-4 peer-focus-visible:ring-primary/20">
        <Check className={cn("size-4 text-white", checked ? "opacity-100" : "opacity-0")} strokeWidth={3.5} />
      </span>
      {label && <span className="leading-5">{label}</span>}
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-xl bg-muted p-1 [scrollbar-width:none]">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn("shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all", value === o.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
          {o.label}{o.count !== undefined && <span className="ml-2 text-muted-foreground">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Small action menu opened from an icon button. Closes on outside click and Escape. */
export function Menu({ label, items }: { label: string; items: { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <Button variant="outline" size="icon" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><MoreHorizontal className="size-4" /></Button>
      {open && <div role="menu" className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl border border-border bg-card p-2 shadow-[0_8px_28px_rgba(0,0,0,0.14)]">
        {items.map((it) => <button key={it.label} role="menuitem" onClick={() => { setOpen(false); it.onClick(); }} className={cn("flex h-10 w-full items-center gap-4 rounded-lg px-4 text-left text-sm font-medium transition-colors hover:bg-muted", it.danger && "text-destructive hover:bg-destructive-soft")}>{it.icon}{it.label}</button>)}
      </div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn("relative h-6 w-10 rounded-full transition-colors", checked ? "bg-primary" : "bg-border")}>
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-card shadow transition-all", checked ? "left-6" : "left-0.5")} />
    </button>
  );
}

function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  // Keep the latest onClose in a ref. Depending on it directly re-ran this effect on every parent render,
  // which refocused the first field and dropped what the person was typing.
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); closeRef.current(); }
      if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select,textarea,a[href],[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", h);
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>("[data-autofocus],input,textarea,select")?.focus(), 30);
    return () => { document.removeEventListener("keydown", h); document.body.style.overflow = ""; clearTimeout(t); prev?.focus?.(); };
  }, [open]);
  return ref;
}

export function Modal({ open, onClose, title, description, children, footer, wide, dirty }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; wide?: boolean | "full"; dirty?: boolean }) {
  const [ask, setAsk] = useState(false);
  const tryClose = () => (dirty ? setAsk(true) : onClose());
  useEffect(() => { if (!open) setAsk(false); }, [open]);
  const ref = useDialog(open, tryClose);
  const tid = useId();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 animate-in fade-in sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && tryClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={tid} className={cn("relative flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-card shadow-2xl animate-in slide-in-from-bottom-4 sm:rounded-3xl", wide === "full" ? "h-[92vh] sm:max-w-5xl" : wide ? "sm:max-w-2xl" : "sm:max-w-md")}>
        <div className="flex items-start justify-between gap-4 px-6 pt-6">
          <div><h2 id={tid} className="text-lg font-semibold tracking-tight">{title}</h2>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>
          <button aria-label="Close" onClick={tryClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X className="size-5" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>}
        {ask && <DiscardBar onKeep={() => setAsk(false)} onDiscard={() => { setAsk(false); onClose(); }} />}
      </div>
    </div>
  );
}

/** Snapshot of an editable item when it opens. True once it differs, so closing can ask first. */
export function useDirty(value: { id: string } | null, extra?: unknown) {
  const snap = useRef<{ id: string; json: string; extra: string } | null>(null);
  const json = value ? JSON.stringify({ ...value, updatedAt: "" }) : ""; const ex = JSON.stringify(extra ?? null);
  if (!value) snap.current = null; else if (!snap.current || snap.current.id !== value.id) snap.current = { id: value.id, json, extra: ex };
  return !!value && !!snap.current && (snap.current.json !== json || snap.current.extra !== ex);
}
function DiscardBar({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  return <div role="alertdialog" aria-label="Discard changes" className="absolute inset-x-0 bottom-0 z-10 border-t border-border bg-card p-4 shadow-[0_-12px_30px_rgba(10,18,48,.12)]"><p className="font-semibold">Discard what you entered?</p><p className="mt-1 text-sm text-muted-foreground">You have changes that are not saved yet.</p>
    <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" autoFocus onClick={onKeep}>Keep editing</Button><Button variant="danger" onClick={onDiscard}>Discard</Button></div></div>;
}
export function Drawer({ open, onClose, title, children, footer, dirty }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; dirty?: boolean }) {
  const [ask, setAsk] = useState(false);
  const tryClose = () => (dirty ? setAsk(true) : onClose());
  useEffect(() => { if (!open) setAsk(false); }, [open]);
  const ref = useDialog(open, tryClose);
  const tid = useId();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 animate-in fade-in" onMouseDown={(e) => e.target === e.currentTarget && tryClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={tid} className="relative flex h-full w-full max-w-lg flex-col bg-card shadow-2xl animate-in slide-in-from-right">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 id={tid} className="text-lg font-semibold tracking-tight">{title}</h2>
          <button aria-label="Close" onClick={tryClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X className="size-5" /></button>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>}
        {ask && <DiscardBar onKeep={() => setAsk(false)} onDiscard={() => { setAsk(false); onClose(); }} />}
      </div>
    </div>
  );
}

export function Confirm({ open, onClose, onConfirm, title, body, confirmLabel, danger, reason }: { open: boolean; onClose: () => void; onConfirm: (reason: string) => void; title: string; body: ReactNode; confirmLabel: string; danger?: boolean; reason?: string }) {
  const r = useRef<HTMLTextAreaElement>(null);
  const go = () => { const v = r.current?.value.trim() ?? ""; if (reason && !v) { r.current?.focus(); return; } onConfirm(v); onClose(); };
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={danger ? "danger" : "primary"} onClick={go}>{confirmLabel}</Button></>}>
      <div className="space-y-4 text-sm text-muted-foreground">{body}
        {reason && <Field label={reason} required>{(a) => <Textarea ref={r} {...a} />}</Field>}
      </div>
    </Modal>
  );
}

export function Empty({ title, body, action, icon, page }: { title: string; body?: string; action?: ReactNode; icon?: ReactNode; /** Set on a whole page with nothing else on it, so it carries the page heading. */ page?: boolean }) {
  const H = page ? "h1" : "h3";
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">{icon ?? <Inbox className="size-6" />}</div>
      <H className="text-base font-semibold">{title}</H>
      {body && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Banner({ tone, children, action }: { tone: "blue" | "amber" | "red" | "navy"; children: ReactNode; action?: ReactNode }) {
  const c = { blue: "bg-primary-soft text-primary", amber: "bg-warning-soft text-warning", red: "bg-destructive-soft text-destructive", navy: "bg-navy text-white" }[tone];
  return <div role="status" className={cn("flex flex-wrap items-center justify-between gap-4 rounded-2xl px-4 py-4 text-sm font-medium", c)}><div className="flex items-center gap-2 [&>svg]:shrink-0">{children}</div>{action}</div>;
}

export function Avatar({ name, src, size = 36 }: { name: string; src?: string; size?: number }) {
  const ini = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return src ? <img src={src} alt="" style={{ width: size, height: size }} className="rounded-full object-cover" />
    : <span style={{ width: size, height: size, fontSize: size * 0.36 }} className="inline-flex shrink-0 items-center justify-center rounded-full bg-muted font-medium text-foreground">{ini}</span>;
}

export const PageHeader = ({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: null }) => (
  <div className="mb-6">
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <h1 className="flex min-h-10 min-w-0 items-center text-xl font-semibold tracking-[-0.02em] sm:text-2xl">{title}</h1>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
    <div className="min-h-5 max-w-3xl text-sm text-muted-foreground">{subtitle}</div>
  </div>
);

export type Col<T> = { key: string; header: string; render: (r: T) => ReactNode; className?: string; hide?: "lg" | "xl" | "wide" | "xxl"; sort?: (r: T) => string | number | null | undefined };
export type ListFilter<T> = { key: string; label: string; allLabel?: string; options: { value: string; label: string }[]; get: (r: T) => string | string[] | undefined };
/** The one Archived filter every list shares. Archived rows stay out of sight until the person picks "Archived only". */
export const ARCHIVED_KEY = "_archived";
export const archivedFilter = { key: ARCHIVED_KEY, label: "Archived", allLabel: "Active only", options: [{ value: "only", label: "Archived only" }] };

/** One dropdown control for filters and sort. A native select sits invisibly on top, so pickers, keyboard and screen readers behave natively. */
export function Pill({ label, value, onChange, options, allLabel, icon, valueOnly, labelOnly, className }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; allLabel?: string | null; icon?: ReactNode; valueOnly?: boolean; labelOnly?: boolean; className?: string }) {
  const sel = options.find((o) => o.value === value); const on = !!value && !!sel && !labelOnly;
  return (
    <label className={cn("relative inline-flex h-10 max-w-full shrink-0 cursor-pointer items-center gap-2 rounded-lg border bg-card pl-4 pr-4 text-sm transition-colors hover:border-foreground/60 focus-within:border-foreground focus-within:ring-4 focus-within:ring-foreground/10", on && !valueOnly ? "border-foreground bg-muted font-medium" : "border-[#CFC3B3]", className)}>
      {icon}
      <span className={cn("min-w-0 flex-1 truncate", valueOnly && "font-medium")}>{on ? (valueOnly ? sel!.label : <><span className="font-normal text-muted-foreground">{label}</span> {sel!.label}</>) : label}</span>
      <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0">
        {allLabel !== null && <option value="">{allLabel ?? `Any ${label.toLowerCase()}`}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

/** The one toolbar every list uses: search, filters, sort, then page extras and a count. `stacked` is for narrow columns. */
export function ListToolbar({ q, onQ, placeholder, filters, values, onValue, count, total, extra, stacked, sort }: { stacked?: boolean; q: string; onQ: (v: string) => void; placeholder: string; filters: { key: string; label: string; allLabel?: string; options: { value: string; label: string }[] }[]; values: Record<string, string>; onValue: (k: string, v: string) => void; count: number; total: number; extra?: ReactNode; sort?: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; allLabel?: string | null } }) {
  const active = !!q || Object.values(values).some(Boolean);
  const clear = () => { onQ(""); filters.forEach((f) => onValue(f.key, "")); };
  const pw = stacked ? "w-full" : "";
  const search = (
    <div className={cn("relative", stacked ? "w-full" : "w-full sm:w-64")}>
      <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input type="search" aria-label={placeholder} value={q} onChange={(e) => onQ(e.target.value)} placeholder={placeholder} className={cn(fieldBase, "h-10 border-[#CFC3B3] pl-10")} />
    </div>);
  const pills = filters.map((f) => <Pill key={f.key} label={f.label} value={values[f.key] ?? ""} onChange={(v) => onValue(f.key, v)} options={f.options} allLabel={f.allLabel} className={pw} />);
  const sortPill = sort && <Pill label="Sort" icon={<ArrowUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />} labelOnly valueOnly value={sort.value} onChange={sort.onChange} options={sort.options} allLabel={sort.allLabel ?? null} className={pw} />;
  const countEl = <span className="whitespace-nowrap text-sm text-muted-foreground tnum" aria-live="polite">{active ? `${count} of ${total}` : `${total} ${total === 1 ? "item" : "items"}`}</span>;
  const clearBtn = active && <button onClick={clear} className="h-10 rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">Clear</button>;
  if (stacked) return (
    <div className="mb-4 space-y-2" role="search">
      {search}
      <div className="grid grid-cols-2 gap-2">{pills}{sortPill}</div>
      <div className="flex min-h-6 items-center justify-between px-1">{countEl}{active && <button onClick={clear} className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Clear filters</button>}</div>
    </div>);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" role="search">
      {search}{pills}{clearBtn}
      <div className="ml-auto flex max-w-full flex-wrap items-center gap-x-4">{sortPill}{extra}{countEl}</div>
    </div>);
}

/** Applies search, filters and sort. Used by DataTable and by pages that draw their own layout. */
export function useListState<T>(rows: T[], opts: { archived?: (r: T) => boolean; search?: (r: T) => string; filters?: ListFilter<T>[]; sorters?: Record<string, (r: T) => string | number | null | undefined>; initialSort?: { key: string; dir: "asc" | "desc" } }) {
  const [q, setQ] = useState(""); const [values, setValues] = useState<Record<string, string>>({}); const [sort, setSort] = useState(opts.initialSort ?? null);
  const inView = useMemo(() => (opts.archived ? rows.filter((r) => !!opts.archived!(r) === (values[ARCHIVED_KEY] === "only")) : rows).length, [rows, values]); // eslint-disable-line
  const out = useMemo(() => {
    let list = rows; const needle = q.trim().toLowerCase();
    if (opts.archived) { const only = values[ARCHIVED_KEY] === "only"; list = list.filter((r) => !!opts.archived!(r) === only); }
    if (needle && opts.search) list = list.filter((r) => opts.search!(r).toLowerCase().includes(needle));
    for (const f of opts.filters ?? []) { const v = values[f.key]; if (v) list = list.filter((r) => { const g = f.get(r); return Array.isArray(g) ? g.includes(v) : g === v; }); }
    const get = sort && opts.sorters?.[sort.key];
    if (sort && get) { const dir = sort.dir === "asc" ? 1 : -1; list = [...list].sort((a, b) => { const x = get(a), y = get(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" })) * dir; }); }
    return list;
  }, [rows, q, values, sort]); // eslint-disable-line
  const toggle = (key: string) => setSort((s) => (!s || s.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null));
  return { out, total: inView, q, setQ, setSort, values, setValue: (k: string, v: string) => setValues((x) => ({ ...x, [k]: v })), sort, toggle };
}

export const filterSelect = cn(fieldBase, CHEVRON, "h-10 w-auto max-w-[200px] shrink-0 cursor-pointer");
/** Below 640px a table becomes a list of cards: first column as the title, the next few as label and value lines. */
function MobileList<T extends { id: string }>({ rows, cols, onRowClick, ariaLabel }: { rows: T[]; cols: Col<T>[]; onRowClick?: (r: T) => void; ariaLabel: string }) {
  const [head, ...rest] = cols; const shownCols = rest.filter((c) => c.header).slice(0, 4);
  return (
    <div className="sm:hidden">
      <ul aria-label={ariaLabel} className="space-y-4">
        {rows.map((r) => (
          <li key={r.id}><div role={onRowClick ? "button" : undefined} tabIndex={onRowClick ? 0 : undefined} onClick={() => onRowClick?.(r)} onKeyDown={(e) => { if (onRowClick && (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); onRowClick(r); } }} className="rounded-2xl border border-border bg-card p-4 text-sm">
            <div className="font-medium">{head.render(r)}</div>
            <dl className="mt-4 space-y-2">{shownCols.map((c) => <div key={c.key} className="flex items-center justify-between gap-4"><dt className="text-muted-foreground">{c.header}</dt><dd className="flex min-w-0 flex-wrap justify-end gap-1 text-right">{c.render(r)}</dd></div>)}</dl>
          </div></li>))}
      </ul>
    </div>
  );
}
const sortWords = (h: string): [string, string] => /updated|until|date|created|expir|published/i.test(h) ? ["oldest first", "newest first"] : /ready|used|view|count|claims|products/i.test(h) ? ["lowest first", "highest first"] : ["A to Z", "Z to A"];
const HIDE: Record<string, string> = { "": "", lg: "hidden lg:table-cell", xl: "hidden xl:table-cell", wide: "hidden min-[1400px]:table-cell", xxl: "hidden min-[1600px]:table-cell" };
/** The sort menu every list shares: one pair of options per sortable column. */
export function sortOptionsFor<T>(cols: Col<T>[]) { return cols.filter((c) => c.sort).flatMap((c) => { const k = sortWords(c.header); return [{ value: `${c.key}:asc`, label: `${c.header}, ${k[0]}` }, { value: `${c.key}:desc`, label: `${c.header}, ${k[1]}` }]; }); }

export function DataTable<T extends { id: string }>({ rows, cols, onRowClick, selectable, selected, onSelect, empty, ariaLabel, search, searchPlaceholder, filters, toolbarExtra, initialSort, sortCtl, archived }: {
  archived?: (r: T) => boolean;
  sortCtl?: { sort: { key: string; dir: "asc" | "desc" } | null; toggle: (k: string) => void; setSort: (s: { key: string; dir: "asc" | "desc" } | null) => void };
  rows: T[]; cols: Col<T>[]; onRowClick?: (r: T) => void; selectable?: boolean; selected?: string[]; onSelect?: (ids: string[]) => void; empty: ReactNode; ariaLabel: string;
  search?: (r: T) => string; searchPlaceholder?: string; filters?: ListFilter<T>[]; toolbarExtra?: ReactNode; initialSort?: { key: string; dir: "asc" | "desc" };
}) {
  const tid = useId();
  const sorters = Object.fromEntries(cols.filter((c) => c.sort).map((c) => [c.key, c.sort!]));
  const L = useListState(rows, { archived, search, filters, sorters: sortCtl ? {} : sorters, initialSort });
  const hasArch = !!archived && rows.some(archived);
  useEffect(() => { if (!hasArch && L.values[ARCHIVED_KEY]) L.setValue(ARCHIVED_KEY, ""); }, [hasArch]); // eslint-disable-line
  const shown = L.out; const sort = sortCtl ? sortCtl.sort : L.sort; const toggleSort = sortCtl ? sortCtl.toggle : L.toggle;
  const sortOpts = sortOptionsFor(cols);
  if (!rows.length) return <>{toolbarExtra && <div className="mb-4 flex justify-end">{toolbarExtra}</div>}<Card>{empty}</Card></>;
  const all = selectable && selected && shown.length > 0 && shown.every((r) => selected.includes(r.id));
  const showBar = !!search || !!filters?.length;
  return (
    <>
      {showBar && <ListToolbar q={L.q} onQ={L.setQ} placeholder={searchPlaceholder ?? "Search"} filters={[...(filters ?? []), ...(hasArch ? [archivedFilter] : [])]} values={L.values} onValue={L.setValue} count={shown.length} total={L.total} extra={toolbarExtra}
        sort={sortOpts.length ? { value: L.sort ? `${L.sort.key}:${L.sort.dir}` : "", onChange: (v) => { if (!v) L.setSort(null); else { const [key, dir] = v.split(":"); L.setSort({ key, dir: dir as "asc" | "desc" }); } }, options: sortOpts, allLabel: "Default order" } : undefined} />}
      {shown.length > 0 && <MobileList rows={shown} cols={cols} onRowClick={onRowClick} ariaLabel={ariaLabel} />}
      <Card className="hidden overflow-hidden sm:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" aria-label={ariaLabel}>
            <thead>
              <tr className="border-b border-border text-sm font-medium text-muted-foreground">
                {selectable && <th className="w-12 px-6 py-4"><Checkbox checked={!!all} onChange={(v) => onSelect?.(v ? shown.map((r) => r.id) : [])} label={<span className="sr-only">Select all</span>} /></th>}
                {cols.map((c) => {
                  const on = sort?.key === c.key;
                  return <th key={c.key} scope="col" aria-sort={on ? (sort!.dir === "asc" ? "ascending" : "descending") : c.sort ? "none" : undefined} className={cn("whitespace-nowrap px-4 py-4 font-medium", HIDE[c.hide ?? ""], c.className)}>
                    {c.sort ? <button onClick={() => toggleSort(c.key)} className={cn("-mx-2 inline-flex items-center gap-2 rounded-lg px-2 py-1 transition-colors hover:bg-muted hover:text-foreground", on && "text-foreground")}>{c.header}{on ? (sort!.dir === "asc" ? <ArrowUp aria-hidden className="size-4" /> : <ArrowDown aria-hidden className="size-4" />) : <ChevronsUpDown aria-hidden className="size-4 opacity-40" />}</button> : c.header || <span className="sr-only">Actions</span>}
                  </th>;
                })}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} onClick={() => onRowClick?.(r)}
                  className={cn("border-b border-border/70 last:border-0 transition-colors", onRowClick && "cursor-pointer hover:bg-muted/60 focus-within:bg-muted")}>
                  {selectable && <td className="px-6 py-4"><Checkbox checked={!!selected?.includes(r.id)} onChange={(v) => onSelect?.(v ? [...(selected ?? []), r.id] : (selected ?? []).filter((x) => x !== r.id))} label={<span className="sr-only">Select row</span>} /></td>}
                  {cols.map((c, ci) => <td key={c.key} className={cn("h-14 whitespace-nowrap px-4 py-0 align-middle", ci === 0 && onRowClick && "relative", HIDE[c.hide ?? ""], c.className)}>
                    {ci === 0 && onRowClick ? <>
                      <button type="button" aria-labelledby={`${tid}-${r.id}`} onClick={(e) => { e.stopPropagation(); onRowClick(r); }} className="absolute inset-0 z-0 cursor-pointer rounded-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" />
                      <div id={`${tid}-${r.id}`} className="relative z-10 w-fit max-w-full">{c.render(r)}</div></> : c.render(r)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <div className="px-6 py-14 text-center"><p className="font-semibold">Nothing matches</p><p className="mt-1 text-sm text-muted-foreground">Try a different search or clear the filters.</p></div>}
        </div>
      </Card>
    </>
  );
}

export function Thumb({ src, name, size = 40 }: { src?: string; name: string; size?: number }) {
  return src ? <img src={src} alt="" style={{ width: size, height: size }} className="rounded-xl object-cover" />
    : <span style={{ width: size, height: size, fontSize: size * 0.4 }} className="inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-muted to-[#DDD2C4] font-semibold text-foreground">{name[0]?.toUpperCase()}</span>;
}

export type FileDropText = { drop: string; replace: string; remove: string; file: string; image: string; tooLarge: string };
/** A file name rides inside the stored data URL (data:type;name=...;base64,...) so it survives saving without a new field. */
export const withFileName = (url: string, name?: string) => (name && !url.includes(";name=") ? url.replace(";base64,", `;name=${encodeURIComponent(name)};base64,`) : url);
export const fileNameOf = (url?: string) => { if (isPrivate(url)) return nameFromPath(url); const m = /^data:[^;,]+;name=([^;,]+);/.exec(url ?? ""); try { return m ? decodeURIComponent(m[1]) : ""; } catch { return ""; } };
export const stripFileName = (url: string) => url.replace(/;name=[^;,]+;base64,/, ";base64,");
const isPicture = (v: string) => v.startsWith("data:image") || /^https?:.*\.(png|jpe?g|webp)$/i.test(v);
const FILE_TEXT: FileDropText = { drop: "Drop a file or click to upload", replace: "Replace", remove: "Remove", file: "File attached", image: "Image attached", tooLarge: "File is too large. Keep it under 4 MB." };
export function FileDrop({ label, accept, value, onChange, onSource, hint, text }: { label: string; accept: string; value?: string; onChange: (dataUrl: string | undefined) => void; /** Gets a sharper copy of a photo (up to 1800px) for reading by AI. The stored copy stays small. */ onSource?: (dataUrl: string | undefined) => void; hint?: string; text?: Partial<FileDropText> }) {
  const tx = { ...FILE_TEXT, ...text };
  const id = useId();
  const read = (f?: File) => {
    if (!f) return;
    if (f.size > 4_000_000) return void import("sonner").then(({ toast }) => toast.error(tx.tooLarge));
    if (f.type.startsWith("image/")) {
      const img = new Image(); const url = URL.createObjectURL(f);
      img.onload = () => {
        const s = Math.min(1, 640 / Math.max(img.width, img.height)); const c = document.createElement("canvas");
        c.width = img.width * s; c.height = img.height * s; c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        if (onSource) { const k = Math.min(1, 1800 / Math.max(img.width, img.height)); const h = document.createElement("canvas"); h.width = img.width * k; h.height = img.height * k; h.getContext("2d")!.drawImage(img, 0, 0, h.width, h.height); onSource(h.toDataURL("image/jpeg", 0.85)); }
        onChange(withFileName(c.toDataURL("image/jpeg", 0.82), f.name)); URL.revokeObjectURL(url);
      };
      img.src = url;
    } else { const fr = new FileReader(); fr.onload = () => { onSource?.(String(fr.result)); onChange(withFileName(String(fr.result), f.name)); }; fr.readAsDataURL(f); }
  };
  return (
    <div className="space-y-2">
      <span className="text-sm font-medium">{label}</span>
      <input id={id} type="file" accept={accept} className="sr-only" onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
      {value ? (
        <div className="flex items-center gap-4 rounded-xl border border-border p-2">
          {isPicture(value) ? <img src={value} alt="" className="size-12 shrink-0 rounded-lg object-cover" /> : <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><FileText className="size-5" /></span>}
          {(() => { const nm = fileNameOf(value); return nm
            ? <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium" title={nm}>{nm}</span><span className="block text-xs text-muted-foreground">Attached</span></span>
            : <span className="min-w-0 flex-1 truncate text-sm font-medium">{isPicture(value) ? tx.image : tx.file}</span>; })()}
          <label htmlFor={id} className="inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#CFC3B3] bg-card px-4 text-sm font-medium transition-colors hover:border-foreground hover:bg-muted">{tx.replace}</label>
          <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive-soft" onClick={() => onChange(undefined)}>{tx.remove}</Button>
        </div>
      ) : (
        <label htmlFor={id} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); read(e.dataTransfer.files[0]); }}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#C2B5A4] bg-muted/40 px-4 py-4 text-sm text-muted-foreground transition-colors hover:border-foreground hover:bg-muted hover:text-foreground">
          <Upload className="size-4" />{tx.drop}
        </label>
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Shows a file that is already saved: its name, that it is attached, and a way to download it. */
export function AttachedFile({ url, label = "File" }: { url?: string; label?: string }) {
  const nm = fileNameOf(url); const img = !!url?.startsWith("data:image");
  return (
    <div className="space-y-2">
      <span className="text-sm font-medium">{label}</span>
      {url ? (
        <div className="flex items-center gap-4 rounded-xl border border-border p-2">
          {img ? <img src={url} alt="" className="size-12 shrink-0 rounded-lg object-cover" /> : <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><FileText className="size-5" aria-hidden /></span>}
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium" title={nm || undefined}>{nm || (img ? "Image attached" : "File attached")}</span>{nm && <span className="block text-xs text-muted-foreground">Attached</span>}</span>
          <Button size="sm" variant="outline" onClick={() => void openFile(url, nm || (img ? "image" : "document"))}>Download</Button>
        </div>
      ) : <p className="text-sm text-warning">No file attached</p>}
    </div>
  );
}

/** Distinct values of a field as filter options, sorted. */
export const optionsOf = <T,>(rows: T[], get: (r: T) => string | undefined | null) => [...new Set(rows.map(get).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b)).map((v) => ({ value: v, label: v }));

export function UnderlineTabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex max-w-full gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]">
      {options.map((o) => <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
        className={cn("-mb-px h-12 shrink-0 whitespace-nowrap border-b-2 px-2 text-sm font-medium sm:px-4 transition-colors", value === o.value ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{o.label}</button>)}
    </div>);
}

/** Saved confirmation that stays next to the button that was pressed. It does not disappear on a timer,
 *  and it clears itself as soon as the form is edited again (pass `stamp` and reset it on change). */
export function SavedNote({ at }: { at: Date | null }) {
  return (
    <span role="status" aria-live="polite" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-success">
      {at && <><Check aria-hidden className="size-4" strokeWidth={3} />Saved at {at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</>}
    </span>
  );
}

/** A country dropdown. Keeps an older typed value selectable so nothing already saved is lost. */
export const CountrySelect = forwardRef<HTMLSelectElement, Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange"> & { value: string; onChange: (v: string) => void; empty?: string }>(({ value, onChange, empty = "Choose a country", ...p }, ref) => (
  <Select ref={ref} {...p} value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">{empty}</option>
    {value && !COUNTRIES.includes(value) && <option value={value}>{value}</option>}
    {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
  </Select>
));
CountrySelect.displayName = "CountrySelect";
