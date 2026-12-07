import { ReactNode, useState } from "react";
import { X } from "lucide-react";
import { Button } from "../ui/button";

export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h3 className="text-base">{title}</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground" aria-label="Close"><X className="size-4" /></button>
        </div>
        <div className="p-6">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export interface FieldDef {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "select" | "textarea" | "url";
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
}

const input = "h-10 w-full rounded-md border border-border bg-input-background px-3 text-sm outline-none focus:border-ring";

export function FormModal({
  title, fields, initial = {}, submitLabel = "Save", onSubmit, onClose,
}: {
  title: string;
  fields: FieldDef[];
  initial?: Record<string, string>;
  submitLabel?: string;
  /** Return true when saved; the modal closes. */
  onSubmit: (values: Record<string, string>) => Promise<boolean>;
  onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? (f.type === "select" ? f.options?.[0]?.value ?? "" : "")])));
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setValues((p) => ({ ...p, [k]: v }));

  return (
    <Modal title={title} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const ok = await onSubmit(values);
          setBusy(false);
          if (ok) onClose();
        }}
      >
        {fields.map((f) => (
          <label key={f.name} className="flex flex-col gap-1.5 text-sm">
            <span>{f.label}{f.required && <span className="text-accent"> *</span>}</span>
            {f.type === "select" ? (
              <select value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} required={f.required} className={`${input} pr-8`}>
                {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : f.type === "textarea" ? (
              <textarea value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} required={f.required} rows={3} placeholder={f.placeholder} className="rounded-md border border-border bg-input-background px-3 py-2 text-sm outline-none focus:border-ring" />
            ) : (
              <input type={f.type ?? "text"} value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} required={f.required} placeholder={f.placeholder} step={f.type === "number" ? "any" : undefined} className={input} />
            )}
          </label>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : submitLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}
