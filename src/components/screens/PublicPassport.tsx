import { useEffect, useState } from "react";
import { ShieldCheck, MapPin, Recycle, FileCheck2, Users } from "lucide-react";
import { Img } from "../common/Img";
import { QR } from "../common/QR";
import { supabase } from "@/lib/supabase";
import type { PublicPassportData } from "@/lib/types";

/** The page a customer sees after scanning a QR code. No sign-in; reads one published snapshot. */
export function PublicPassport({ publicId }: { publicId: string }) {
  const [state, setState] = useState<"loading" | "missing" | PublicPassportData>("loading");

  useEffect(() => {
    supabase.rpc("get_public_passport", { p_public_id: publicId }).then(({ data, error }) => {
      setState(error || !data ? "missing" : (data as PublicPassportData));
    });
  }, [publicId]);

  if (state === "loading") return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading passport…</div>;
  if (state === "missing") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 px-6 text-center">
        <ShieldCheck className="size-8 text-muted-foreground" />
        <h1 className="text-xl">Passport not available</h1>
        <p className="max-w-sm text-sm text-muted-foreground">This passport does not exist, has not been published, or is not public.</p>
      </div>
    );
  }

  const p = state;
  const date = p.batch.manufactured_on ? new Date(p.batch.manufactured_on).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : null;
  const labels: [string, string][] = [["c_marking", "Compliance marking"], ["substances_of_concern", "Substances of concern"], ["carbon_footprint", "Carbon footprint"], ["energy_efficiency", "Energy efficiency"], ["resource_use", "Resource use"], ["usage", "Installation and use"], ["repair", "Repair"], ["care", "Care"], ["end_of_life", "End of life"], ["declaration", "Declaration"]];
  const declaredRows = labels.map(([k, l]) => [l, p.product.declared?.[k]] as [string, string | undefined]).filter(([, v]) => v && v.trim()) as [string, string][];
  const origins = [...new Set(p.components.map((c) => c.origin).filter(Boolean))] as string[];

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-5 py-8">
        <div className="mb-6 flex items-center justify-center gap-2 rounded-full border border-border bg-secondary py-2 text-sm text-muted-foreground">
          <ShieldCheck className="size-4" /> Digital Product Passport · published by {p.organisation}
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="aspect-[16/9] overflow-hidden bg-secondary"><Img src={p.product.image_path} alt={p.product.name} className="size-full object-cover" /></div>
          <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">{p.organisation}</div>
              <h1 className="mt-1 font-serif text-3xl">{p.product.name}</h1>
              <p className="mt-1 font-mono text-xs text-muted-foreground">Batch {p.batch.code}{date && ` · ${date}`}</p>
              {p.product.description && <p className="mt-3 text-sm text-muted-foreground">{p.product.description}</p>}
            </div>
            <div className="shrink-0 self-start rounded-lg border border-border p-2"><QR text={window.location.href} size={92} /></div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Section title="Materials" icon={Recycle}>
            {p.components.map((c, i) => <Row key={i} k={c.material ?? c.name} v={c.name} />)}
            {p.components.length === 0 && <p className="text-sm text-muted-foreground">Not provided.</p>}
          </Section>
          <Section title="Origin" icon={MapPin}>
            {origins.map((o) => <Row key={o} k="Material origin" v={o} />)}
            {origins.length === 0 && <p className="text-sm text-muted-foreground">Not provided.</p>}
          </Section>
          {(p.batch.factory || p.batch.country_of_production || p.batch.composition) && (
            <div className="sm:col-span-2">
              <Section title="Made by" icon={MapPin}>
                {p.batch.factory && <Row k="Factory" v={`${p.batch.factory.name}${p.batch.factory.country ? `, ${p.batch.factory.country}` : ""}`} />}
                {p.batch.country_of_production && <Row k="Country of production" v={p.batch.country_of_production} />}
                {p.batch.composition && <Row k="Raw material composition" v={p.batch.composition} />}
              </Section>
            </div>
          )}
          {declaredRows.length > 0 && (
            <div className="sm:col-span-2">
              <Section title="Declared by the manufacturer" icon={Recycle}>
                {declaredRows.map(([k, v]) => <Block key={k} k={k} v={v} />)}
              </Section>
            </div>
          )}
          {(p.artisans?.length ?? 0) > 0 && (
            <div className="sm:col-span-2">
              <Section title="Made by hand" icon={Users}>
                {p.artisans!.map((a, i) => <Row key={i} k={a.name ?? "Artisan"} v={a.role ?? ""} />)}
                <p className="pt-2 text-xs text-muted-foreground">Shown with the artisans' consent.</p>
              </Section>
            </div>
          )}
          <div className="sm:col-span-2">
            <Section title="Claims supported by evidence" icon={FileCheck2}>
              {p.claims.map((c, i) => <Row key={i} k={c.statement} v={c.type ?? ""} />)}
              {p.claims.length === 0 && <p className="text-sm text-muted-foreground">No claims are published for this batch.</p>}
              <p className="pt-2 text-xs text-muted-foreground">Claims are made by {p.organisation}. Each is backed by supporting documents on file.</p>
            </Section>
          </div>
        </div>

        <p className="mt-6 text-center font-mono text-xs text-muted-foreground">Passport version {p.version} · issued {new Date(p.published_at).toLocaleString("en-GB")} · Powered by AEhsas</p>
      </div>
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: any; children: any }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center gap-2"><Icon className="size-4 text-primary" /><h3 className="text-base">{title}</h3></div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-2 text-sm last:border-0 last:pb-0">
      <span className="text-foreground">{k}</span><span className="shrink-0 text-muted-foreground">{v}</span>
    </div>
  );
}

function Block({ k, v }: { k: string; v: string }) {
  return <div className="border-b border-border/60 pb-3 text-sm last:border-0 last:pb-0"><div className="text-xs font-medium text-muted-foreground">{k}</div><p className="mt-1 whitespace-pre-line">{v}</p></div>;
}
