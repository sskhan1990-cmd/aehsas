import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { navigate, usePath } from "@/lib/router";
import { dismissChecklist } from "@/lib/store";
import { useSetup } from "@/lib/setup";
import { Button, cn } from "../ui/ui";

/** Follows the person through setup. Says where they are, confirms each finished step and offers the next one.
 *  It never appears on the dashboard (which has its own steps) or once setup is done or dismissed. */
export function SetupGuide() {
  const { steps, complete, w } = useSetup(); const path = usePath().split("?")[0];
  const doneNow = steps.filter((s) => s.done).length; const prev = useRef(doneNow);
  const [justRaw, setJust] = useState<{ text: string; path: string } | null>(null);
  const just = justRaw && justRaw.path === path ? justRaw.text : null;
  useEffect(() => {
    if (doneNow > prev.current) { const i = steps.findIndex((s, k) => s.done && k === doneNow - 1); setJust({ text: steps[Math.max(0, i)]?.doneText ?? "Step done", path }); }
    prev.current = doneNow;
  }, [doneNow]); // eslint-disable-line
  if (complete && just && steps.every((s) => s.done) && !path.startsWith("/passports")) return (
    <section aria-label="Setup complete" className="mb-4 mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-success/30 bg-success-soft px-4 py-3">
      <div role="status" aria-live="polite" className="min-w-0 flex-1"><p className="flex items-center gap-2 text-sm font-semibold text-success"><Check aria-hidden className="size-4 shrink-0" strokeWidth={3} />{just}. Setup complete.</p><p className="mt-0.5 text-sm text-muted-foreground">You can now add more products, ask suppliers for documents and build compliance packs.</p></div>
      <Button onClick={() => { setJust(null); navigate("/passports"); }}>View passports<ArrowRight className="size-4" /></Button>
      <button onClick={() => setJust(null)} className="rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close message"><X aria-hidden className="inline size-3.5" /> Close</button>
    </section>
  );
  if (complete || path === "/" || path.startsWith("/settings") || path.startsWith("/admin") || /^\/products\/[^/]+/.test(path) || !w.canWrite) return null;
  const cur = steps.findIndex((s) => !s.done); if (cur < 0) return null; const step = steps[cur];
  const here = step.to.split("?")[0] === path;
  const go = () => { setJust(null); navigate(step.to); };
  return (
    <section aria-label="Setup progress" className={cn("mb-4 mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border px-4 py-3", just ? "border-success/30 bg-success-soft" : "border-border bg-card")}>
      <div role="status" aria-live="polite" className="min-w-0 flex-1">
        {just
          ? <p className="flex items-center gap-2 text-sm font-semibold text-success"><Check aria-hidden className="size-4 shrink-0" strokeWidth={3} />{just}. Well done.</p>
          : <p className="text-sm font-semibold">Getting started, step {cur + 1} of {steps.length}</p>}
        <p className="mt-0.5 text-sm text-muted-foreground">{just ? `Next: ${step.label.toLowerCase()}. ${step.why}` : here ? `${step.why} Use the Add button on this page.` : step.why}</p>
      </div>
      {(just || !here) && <Button onClick={go}>{just ? `Next: ${step.label}` : step.label}<ArrowRight className="size-4" /></Button>}
      <button onClick={dismissChecklist} className="rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Hide setup guide"><X aria-hidden className="inline size-3.5" /> Hide</button>
    </section>
  );
}
