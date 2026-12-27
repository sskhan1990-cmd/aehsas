import { useEffect, useState } from "react";
import { useWs } from "./common";
import { Button, Checkbox, Chip, Modal } from "@/components/ui/ui";

export function ArtisanPicker({ open, onClose, selected, onDone, factoryId }: { open: boolean; onClose: () => void; selected: string[]; onDone: (ids: string[]) => void; factoryId?: string }) {
  const w = useWs(); const [sel, setSel] = useState<string[]>(selected);
  useEffect(() => { if (open) setSel(selected); }, [open]); // eslint-disable-line
  return (
    <Modal open={open} onClose={onClose} dirty={[...sel].sort().join() !== [...selected].sort().join()} title="Choose artisans" description="Only artisans with recorded consent appear publicly." footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={() => { onDone(sel); onClose(); }}>Use {sel.length} selected</Button></>}>
      <div className="divide-y divide-border">
        {w.artisans.filter((a) => !a.archived).map((a) => (
          <div key={a.id} className="flex items-center justify-between py-2"><Checkbox checked={sel.includes(a.id)} onChange={(v) => setSel((s) => (v ? [...s, a.id] : s.filter((x) => x !== a.id)))} label={<span className="font-semibold">{a.publicName} <span className="font-normal text-muted-foreground">{a.role}</span>{factoryId && a.factoryId && a.factoryId !== factoryId && <span className="block text-xs font-normal text-warning">Works at {w.factories.find((f) => f.id === a.factoryId)?.name ?? "another factory"}, not this product's factory</span>}</span>} />
            <Chip tone={a.consent === "given" ? "green" : a.consent === "withdrawn" ? "red" : "grey"}>{a.consent === "given" ? "Consent" : a.consent === "withdrawn" ? "Withdrawn" : "Not recorded"}</Chip></div>
        ))}
        {!w.artisans.filter((a) => !a.archived).length && <p className="py-6 text-center text-sm text-muted-foreground">No artisans yet. Add them under Artisans.</p>}
      </div>
    </Modal>
  );
}
