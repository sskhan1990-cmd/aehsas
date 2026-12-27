import { useEffect, useState } from "react";
import { useWs } from "./common";
import { consentState } from "./Artisans";
import { Button, Checkbox, Chip, Modal } from "@/components/ui/ui";

export function PersonPicker({ kind, open, onClose, selected, onDone, factoryId }: { kind: "artisan" | "designer"; open: boolean; onClose: () => void; selected: string[]; onDone: (ids: string[]) => void; factoryId?: string }) {
  const w = useWs(); const [sel, setSel] = useState<string[]>(selected); const list = w.artisans.filter((a) => !a.archived && (a.kind ?? "artisan") === kind);
  useEffect(() => { if (open) setSel(selected); }, [open]); // eslint-disable-line
  return (
    <Modal open={open} onClose={onClose} dirty={[...sel].sort().join() !== [...selected].sort().join()} title={`Choose ${kind}s`} description="Only people with a signed consent form appear publicly." footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={() => { onDone(sel); onClose(); }}>Use {sel.length} selected</Button></>}>
      <div className="divide-y divide-border">
        {list.map((a) => { const c = consentState(a); return (
          <div key={a.id} className="flex items-center justify-between py-2"><Checkbox checked={sel.includes(a.id)} onChange={(v) => setSel((s) => (v ? [...s, a.id] : s.filter((x) => x !== a.id)))} label={<span className="font-semibold">{a.publicName} <span className="font-normal text-muted-foreground">{a.role}</span>{kind === "artisan" && factoryId && a.factoryId && a.factoryId !== factoryId && <span className="block text-xs font-normal text-warning">Works at {w.factories.find((f) => f.id === a.factoryId)?.name ?? "another factory"}, not this product's factory</span>}</span>} />
            <Chip tone={c.tone}>{c.label}</Chip></div>); })}
        {!list.length && <p className="py-6 text-center text-sm text-muted-foreground">No {kind}s yet. Add them under Artisans and designers.</p>}
      </div>
    </Modal>
  );
}
