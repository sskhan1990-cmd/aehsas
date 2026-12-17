import { BarChart3, Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { useWs } from "./common";
import { navigate } from "@/lib/router";
import { Button, Card, PageHeader } from "@/components/ui/ui";
import { ASSURANCE_LABEL, claimStatus, daysFromNow, evidenceStatus, fmtDate, readinessItems, recordStatus } from "@/lib/rules";

const pctOf = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 100);
const cell = (v: unknown) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function download(name: string, head: string[], rows: unknown[][]) {
  const csv = [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  toast.success(`${rows.length} ${rows.length === 1 ? "row" : "rows"} exported`);
}

export function Reports() {
  const w = useWs(); const { db } = w;
  const records = w.records.filter((r) => !r.archived), evidence = w.evidence.filter((e) => !e.archived), claims = w.claims.filter((c) => !c.archived);
  const mats = w.materials.filter((m) => !m.archived), arts = w.artisans.filter((a) => !a.archived), facs = w.factories.filter((f) => !f.archived);
  const pct = (r: (typeof records)[number]) => { const it = readinessItems(r, { factoryCount: w.factories.length }); return pctOf(it.filter((i) => i.ok).length, it.length); };
  const areas = [
    { label: "Products", value: pctOf(records.reduce((a, r) => a + pct(r), 0), records.length * 100) },
    { label: "Materials", value: pctOf(mats.filter((m) => m.kind && m.origin).length, mats.length) },
    { label: "Evidence", value: pctOf(evidence.filter((e) => e.file && evidenceStatus(e) === "valid").length, evidence.length) },
    { label: "Claims", value: pctOf(claims.filter((c) => claimStatus(c, db) === "backed").length, claims.length) },
    { label: "Artisan consent", value: pctOf(arts.filter((a) => a.consent === "given").length, arts.length) },
  ];
  const name = (list: { id: string; name: string }[], ids?: string[]) => (ids ?? []).map((i) => list.find((x) => x.id === i)?.name).filter(Boolean).join("; ");
  const reports: { title: string; body: string; run: () => void; count: number }[] = [
    { title: "Data completeness", body: "Readiness of every product", count: records.length, run: () => download("data-completeness", ["Code", "Name", "Category", "Status", "Readiness %"], records.map((r) => [r.code, r.name, r.category, recordStatus(db, r).status, pct(r)])) },
    { title: "Evidence expiry", body: "Documents with a validity date, soonest first", count: evidence.filter((e) => e.validUntil).length, run: () => download("evidence-expiry", ["Document", "Type", "Assurance level", "Valid until", "Days left", "Status", "File attached"], evidence.filter((e) => e.validUntil).sort((a, b) => a.validUntil.localeCompare(b.validUntil)).map((e) => [e.name, e.type, ASSURANCE_LABEL[e.assurance], e.validUntil, daysFromNow(e.validUntil), evidenceStatus(e), e.file ? "Yes" : "No"])) },
    { title: "Claims register", body: "Every claim and the evidence behind it", count: claims.length, run: () => download("claims-register", ["Statement", "Status", "Evidence", "Materials", "Products"], claims.map((c) => [c.statement, claimStatus(c, db), name(db.evidence, c.evidenceIds), name(db.materials, c.materialIds), name(db.records, c.productIds)])) },
    { title: "Factories and certificates", body: "Documents held per factory", count: facs.length, run: () => download("factories", ["Factory", "Country", "Role", "Documents"], facs.map((f) => [f.name, f.country, f.role, db.evidence.filter((e) => !e.archived && (e.factoryIds ?? []).includes(f.id)).map((e) => e.name).join("; ")])) },
    { title: "Passport export", body: "Published passports, versions and views", count: w.passports.length, run: () => download("passports", ["Product", "Passport", "Status", "Current version", "Last published", "Views"], w.passports.map((p) => [db.records.find((r) => r.id === p.recordId)?.name, p.id, p.status, p.versions.length, p.versions.length ? fmtDate(p.versions[p.versions.length - 1].publishedAt) : "", p.views])) },
    { title: "Audit trail", body: "Full change history for this workspace", count: w.audit.length, run: () => download("audit-trail", ["When", "Who", "Action", "Detail"], [...w.audit].sort((a, b) => b.at.localeCompare(a.at)).map((x) => [x.at, x.actor, x.action, x.detail])) },
  ];
  const recent = [...w.audit].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  return (
    <>
      <PageHeader title="Reports" subtitle="Completeness, expiry and compliance reporting. Every report downloads as a CSV you can open in Excel." />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card className="p-7">
          <h2 className="text-lg font-medium">Completeness by area</h2><p className="mt-1 text-sm text-muted-foreground">Where to focus to lift overall readiness.</p>
          <div className="mt-7 space-y-5">{areas.map((a) => (
            <div key={a.label} className="grid grid-cols-[110px_1fr] items-center gap-4 text-sm"><span>{a.label}</span>
              <div className="h-5 overflow-hidden rounded-full bg-muted"><div className={`flex h-full items-center justify-end rounded-full px-2 text-[11px] font-medium text-white ${a.value < 50 ? "bg-warning" : "bg-foreground"}`} style={{ width: `${Math.max(a.value, 8)}%` }}>{a.value}%</div></div></div>))}</div>
        </Card>
        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-medium"><FileText className="size-4" />Audit log</h2>
          <ul className="mt-4 divide-y divide-border">{recent.length === 0 && <li className="py-3 text-sm text-muted-foreground">Nothing yet.</li>}{recent.map((x) => <li key={x.id} className="py-3 text-sm"><div className="flex justify-between gap-2"><b className="font-medium">{x.action}</b><span className="mono text-xs text-muted-foreground">{fmtDate(x.at)}</span></div><p className="mono mt-0.5 text-xs text-muted-foreground">{x.detail} · {x.actor}</p></li>)}</ul>
          {["owner", "admin"].includes(w.me.role) && <Button variant="secondary" size="sm" className="mt-3" onClick={() => navigate("/settings?tab=audit")}>Open audit log</Button>}
        </Card>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {reports.map((r) => (
          <Card key={r.title} className="flex items-center gap-4 p-5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted"><BarChart3 className="size-5 text-muted-foreground" /></div>
            <div className="min-w-0 flex-1"><p className="font-medium">{r.title}</p><p className="text-xs text-muted-foreground">{r.body}</p>
              <button onClick={r.run} disabled={r.count === 0} className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"><Download className="size-3.5" />{r.count === 0 ? "Nothing to export" : `Download CSV (${r.count})`}</button></div>
          </Card>))}
      </div>
    </>
  );
}
