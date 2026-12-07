import { useState } from "react";
import { Check, ArrowRight, ShieldCheck, Building2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { supabase } from "@/lib/supabase";
import { useData } from "@/lib/data";
import { loadSampleData } from "@/lib/seed";

const steps = [{ label: "Organisation", icon: Building2 }, { label: "How it works", icon: Sparkles }, { label: "Get started", icon: Sparkles }];
const journey = [
  { t: "Describe what you make", d: "Add products, then the materials, components and suppliers behind them." },
  { t: "Back it with proof", d: "Upload certificates and reports, then link them to the claims you make." },
  { t: "Mark what is verified", d: "Only verified claims with in-date evidence ever appear on a public passport." },
  { t: "Publish and share", d: "Create a batch, publish its passport, and print the QR code for your product." },
];
const input = "h-10 w-full rounded-md border border-border bg-input-background px-3 text-sm outline-none focus:border-ring";

export function Onboarding({ onCreated, onComplete }: { onCreated: () => void; onComplete: () => void }) {
  const { org, products, suppliers, evidence, claims, batches, versions, reload } = useData();
  const [step, setStep] = useState(org ? 1 : 0);
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("Furniture & homeware");
  const [country, setCountry] = useState("United Kingdom");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    onCreated();
    const { error } = await supabase.rpc("create_organisation", { p_name: name.trim(), p_industry: industry, p_country: country });
    if (error) { toast.error(error.message); setBusy(false); return; }
    await reload();
    setBusy(false);
    setStep(1);
  }

  async function sample() {
    if (!org) return;
    setBusy(true);
    try { await loadSampleData(org.id); await reload(); toast.success("Sample furniture data loaded."); }
    catch (e: any) { toast.error(e.message); }
    setBusy(false);
  }

  const tasks = [
    { t: "Add your first product", done: products.length > 0 },
    { t: "Add suppliers & facilities", done: suppliers.length > 0 },
    { t: "Upload supporting evidence", done: evidence.length > 0 },
    { t: "Create your first claim", done: claims.length > 0 },
    { t: "Publish a passport", done: versions.length > 0 && batches.length > 0 },
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-xl">
        <div className="mb-8 flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground"><ShieldCheck className="size-4.5" /></div>
          <span className="font-serif text-xl">AEhsas</span>
        </div>

        <div className="mb-8 flex items-center">
          {steps.map((s, i) => {
            const done = i < step, current = i === step;
            return (
              <div key={s.label} className="flex flex-1 items-center last:flex-none">
                <div className="flex items-center gap-2.5">
                  <div className={`flex size-8 items-center justify-center rounded-full border text-sm transition-colors ${done ? "border-primary bg-primary text-primary-foreground" : current ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>
                    {done ? <Check className="size-4" /> : i + 1}
                  </div>
                  <span className={`hidden text-sm sm:inline ${current ? "text-foreground" : "text-muted-foreground"}`}>{s.label}</span>
                </div>
                {i < steps.length - 1 && <div className={`mx-3 h-px flex-1 ${done ? "bg-primary" : "bg-border"}`} />}
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-border bg-card p-8">
          {step === 0 && (
            <form onSubmit={(e) => { e.preventDefault(); create(); }}>
              <h1 className="text-2xl">Create your organisation</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">This becomes the root of your governed product-data graph.</p>
              <div className="mt-6 grid gap-4">
                <label className="flex flex-col gap-1.5 text-sm"><span>Organisation name</span>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className={input} placeholder="Your company name" />
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5 text-sm"><span>Industry</span>
                    <select value={industry} onChange={(e) => setIndustry(e.target.value)} className={`${input} pr-8`}>
                      <option>Furniture & homeware</option><option>Apparel</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm"><span>Country</span>
                    <select value={country} onChange={(e) => setCountry(e.target.value)} className={`${input} pr-8`}>
                      <option>United Kingdom</option><option>Germany</option><option>France</option><option>Denmark</option><option>Italy</option><option>Poland</option>
                    </select>
                  </label>
                </div>
              </div>
              <div className="mt-8 flex justify-end">
                <Button type="submit" disabled={busy || !name.trim()} className="gap-2">Continue <ArrowRight className="size-4" /></Button>
              </div>
            </form>
          )}

          {step === 1 && (
            <div>
              <h1 className="text-2xl">Welcome{org ? `, ${org.name}` : ""}</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">AEhsas helps you build a Digital Product Passport for each product, backed by evidence. Here is the path in four steps.</p>
              <ol className="mt-6 space-y-4">
                {journey.map((j, i) => (
                  <li key={j.t} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-xs">{i + 1}</span>
                    <div><div className="text-sm">{j.t}</div><p className="text-xs text-muted-foreground">{j.d}</p></div>
                  </li>
                ))}
              </ol>
              <p className="mt-6 rounded-lg bg-secondary px-4 py-3 text-xs text-muted-foreground">Statuses such as "verified" are set by you. AEhsas does not check your documents, so only mark something verified when you are sure.</p>
              <div className="mt-8 flex justify-end"><Button className="gap-2" onClick={() => setStep(2)}>Continue <ArrowRight className="size-4" /></Button></div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h1 className="text-2xl">Ready to start</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">This is your checklist to a first published passport. It stays on your dashboard.</p>
              <div className="mt-6 divide-y divide-border rounded-lg border border-border">
                {tasks.map((x) => (
                  <div key={x.t} className="flex items-center gap-3 px-4 py-3">
                    <div className={`flex size-5 items-center justify-center rounded-full border ${x.done ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{x.done && <Check className="size-3" />}</div>
                    <span className={`text-sm ${x.done ? "text-muted-foreground line-through" : ""}`}>{x.t}</span>
                  </div>
                ))}
              </div>
              {products.length === 0 && (
                <div className="mt-5 rounded-lg border border-dashed border-border p-4 text-sm">
                  <p>Just exploring? Load a small furniture example (products, suppliers, evidence and claims) to see how it works. You can edit everything afterwards.</p>
                  <Button variant="outline" size="sm" className="mt-3" disabled={busy} onClick={sample}>{busy ? "Loading…" : "Load sample furniture data"}</Button>
                </div>
              )}
              <div className="mt-8 flex justify-end">
                <Button className="gap-2" onClick={onComplete}>Go to my dashboard <ArrowRight className="size-4" /></Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
