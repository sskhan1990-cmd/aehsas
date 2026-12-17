import { useMemo, useRef, useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { useWs } from "./common";
import { importBatch } from "@/lib/store";
import { recordStatus } from "@/lib/rules";
import { SHEETS, buildReport, buildTemplate, finalize, parseFile, validate, type Existing, type ParsedSheet, type Row, type SheetName } from "@/lib/importXlsx";
import { navigate } from "@/lib/router";
import { Banner, Button, Card, Chip, PageHeader, Select } from "@/components/ui/ui";

const save = (blob: Blob, name: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const tone = (s: Row["status"]) => (s === "new" ? "green" : s === "duplicate" ? "amber" : "red") as "green" | "amber" | "red";
const word = (s: Row["status"]) => (s === "new" ? "New" : s === "duplicate" ? "Duplicate" : "Error");

export function ImportPage() {
  const w = useWs(); const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ParsedSheet[] | null>(null); const [rows, setRows] = useState<Row[]>([]);
  const [dec, setDec] = useState<Record<string, "skip" | "overwrite">>({}); const [filter, setFilter] = useState<"all" | Row["status"]>("all"); const [tab, setTab] = useState<"all" | SheetName>("all");
  const [done, setDone] = useState<{ outcome: Record<string, string>; created: number; overwritten: number; skipped: number; failed: number } | null>(null);

  const ex: Existing = useMemo(() => ({ records: w.records, materials: w.materials, artisans: w.artisans, factories: w.factories.filter((f) => !f.archived).map((f) => ({ id: f.id, name: f.name })), wsId: w.me.wsId ?? "", statusOf: (r) => { const s = recordStatus(w.db, r); return s.status === "published" ? "Published" : s.status === "revoked" ? "Revoked" : "Draft"; } }), [w]);

  const reset = () => { setParsed(null); setRows([]); setDec({}); setDone(null); setErr(""); setFileName(""); setFilter("all"); setTab("all"); if (input.current) input.current.value = ""; };
  const template = async () => { setBusy("template"); try { save(await buildTemplate({ factories: ex.factories.map((f) => f.name) }), "AEhsas import template.xlsx"); } finally { setBusy(""); } };
  const onFile = async (f?: File) => {
    if (!f) return; reset(); setBusy("read"); setFileName(f.name);
    try {
      const p = await parseFile(f); const r = validate(p, ex); setParsed(p); setRows(r);
      const d: Record<string, "skip" | "overwrite"> = {}; r.filter((x) => x.status === "duplicate").forEach((x) => { d[x.key] = "skip"; }); setDec(d);
      if (!p.length) setErr("None of the tabs Products, Materials, Components or Artisans were found in this file. Use the template from this page.");
      else if (!r.length && !p.some((s) => s.fatal)) setErr("The file has no data rows. Remember grey EXAMPLE rows are ignored.");
    } catch (e: any) { setErr(e.message || "Could not read this file."); } finally { setBusy(""); }
  };

  const counts = useMemo(() => ({ new: rows.filter((r) => r.status === "new").length, duplicate: rows.filter((r) => r.status === "duplicate").length, error: rows.filter((r) => r.status === "error").length }), [rows]);
  const overwrites = rows.filter((r) => r.status === "duplicate" && dec[r.key] === "overwrite").length;
  const shown = rows.filter((r) => (filter === "all" || r.status === filter) && (tab === "all" || r.sheet === tab)).sort((a, b) => ({ error: 0, duplicate: 1, new: 2 }[a.status] - { error: 0, duplicate: 1, new: 2 }[b.status]) || a.row - b.row);
  const sheetsPresent = parsed?.filter((p) => p.rows.length || p.fatal).map((p) => p.sheet) ?? [];

  const run = () => {
    const sets = { records: [] as any[], materials: [] as any[], artisans: [] as any[] }; const outcome: Record<string, string> = {}; let created = 0, overwritten = 0, skipped = 0, failed = 0;
    for (const r of rows) {
      const res = finalize(r, dec[r.key] ?? "skip", ex);
      if (!res) { if (r.status === "error") { outcome[r.key] = "Not imported (errors)"; failed++; } else { outcome[r.key] = "Skipped (duplicate)"; skipped++; } continue; }
      sets[res.table].push(res.item); if (r.status === "new") { outcome[r.key] = "Created as draft"; created++; } else { outcome[r.key] = "Overwritten"; overwritten++; }
    }
    if (!importBatch(sets, `${created} created, ${overwritten} overwritten, ${skipped} skipped, ${failed} with errors (${fileName})`)) { setErr("Nothing was saved. Your workspace is read only right now."); return; }
    setDone({ outcome, created, overwritten, skipped, failed });
  };
  const report = async () => save(await buildReport(rows, done?.outcome ?? {}), "AEhsas import report.xlsx");

  if (!w.canWrite) return <><PageHeader title="Import from Excel" subtitle="Add many products, materials and artisans at once." /><Banner tone="amber">Your workspace is read only, so imports are switched off.</Banner></>;

  return (
    <>
      <PageHeader title="Import from Excel" subtitle="Add many products, materials, components and artisans at once. You see a full preview before anything is saved." />
      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3"><span className="mt-0.5 grid size-9 place-items-center rounded-xl bg-primary-soft text-primary"><FileSpreadsheet className="size-5" /></span>
              <div><p className="text-sm font-bold">1. Download the template</p><p className="text-sm text-muted-foreground">One workbook with a tab each for Products, Materials, Components and Artisans, dropdowns, and a Read me tab. Always start from this file so every upload has the same shape.</p></div></div>
            <Button variant="secondary" onClick={template} disabled={busy === "template"}><Download className="size-4" />{busy === "template" ? "Preparing" : "Download template"}</Button>
          </div>
        </Card>

        {!done && <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3"><span className="mt-0.5 grid size-9 place-items-center rounded-xl bg-primary-soft text-primary"><Upload className="size-5" /></span>
              <div><p className="text-sm font-bold">2. Upload your filled file</p><p className="text-sm text-muted-foreground">.xlsx up to 5 MB. Everything arrives as a draft and nothing is published.</p>{fileName && <p className="mt-1 text-xs font-semibold">{fileName}</p>}</div></div>
            <div className="flex gap-2">{parsed && <Button variant="ghost" onClick={reset}>Start over</Button>}<Button onClick={() => input.current?.click()} disabled={busy === "read"}>{busy === "read" ? "Reading" : parsed ? "Choose another file" : "Choose file"}</Button></div>
            <input ref={input} type="file" accept=".xlsx" className="sr-only" aria-label="Upload filled template" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
          {err && <div className="mt-4"><Banner tone="red">{err}</Banner></div>}
          {parsed?.filter((p) => p.fatal).map((p) => <div key={p.sheet} className="mt-3"><Banner tone="red"><b>{p.sheet} tab.</b> {p.fatal}</Banner></div>)}
          {parsed?.flatMap((p) => p.notes.map((n, i) => <p key={p.sheet + i} className="mt-2 text-xs text-muted-foreground">{p.sheet}: {n}</p>))}
        </Card>}

        {parsed && rows.length > 0 && !done && (
          <Card className="p-5">
            <p className="text-sm font-bold">3. Check the preview</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {([["all", `All ${rows.length}`], ["new", `New ${counts.new}`], ["duplicate", `Duplicates ${counts.duplicate}`], ["error", `Errors ${counts.error}`]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setFilter(k as any)} aria-pressed={filter === k} className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${filter === k ? "bg-navy text-white" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{l}</button>
              ))}
              {sheetsPresent.length > 1 && <Select aria-label="Filter by tab" className="ml-auto h-9 w-44" value={tab} onChange={(e) => setTab(e.target.value as any)}><option value="all">All tabs</option>{SHEETS.filter((s) => sheetsPresent.includes(s)).map((s) => <option key={s} value={s}>{s}</option>)}</Select>}
            </div>
            {counts.duplicate > 0 && <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-warning-soft px-4 py-3 text-sm"><span className="font-semibold">{counts.duplicate} row{counts.duplicate === 1 ? " already exists" : "s already exist"}.</span><span className="text-muted-foreground">Choose skip or overwrite for each one. Empty cells never erase existing data.</span>
              <span className="ml-auto flex gap-2"><Button size="sm" variant="secondary" onClick={() => setDec(Object.fromEntries(Object.keys(dec).map((k) => [k, "skip"])))}>Skip all</Button><Button size="sm" variant="secondary" onClick={() => setDec(Object.fromEntries(Object.keys(dec).map((k) => [k, "overwrite"])))}>Overwrite all</Button></span></div>}
            {counts.error > 0 && <p className="mt-3 text-sm text-muted-foreground">Rows with errors will not be imported. Fix them in your file and upload again, or import the rest now and use the report to fix the others.</p>}
            <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-muted/60 text-[11px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-3 py-2.5">Tab</th><th className="px-3 py-2.5">Row</th><th className="px-3 py-2.5">Name</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Details</th><th className="px-3 py-2.5">Action</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {shown.slice(0, 500).map((r) => (
                    <tr key={r.key} className="align-top">
                      <td className="px-3 py-2.5 text-muted-foreground">{r.sheet}</td><td className="px-3 py-2.5 mono">{r.row}</td><td className="px-3 py-2.5 font-semibold">{r.label}</td>
                      <td className="px-3 py-2.5"><Chip tone={tone(r.status)}>{word(r.status)}</Chip></td>
                      <td className="px-3 py-2.5 text-[13px]">
                        {r.errors.map((e, i) => <p key={i} className="text-destructive">{e}</p>)}{r.note && <p className="text-warning">{r.note}</p>}{r.warnings.map((e, i) => <p key={i} className="text-muted-foreground">{e}</p>)}{!r.errors.length && !r.note && !r.warnings.length && <span className="text-muted-foreground">Ready</span>}
                      </td>
                      <td className="px-3 py-2.5">{r.status === "duplicate" ? <Select aria-label={`Action for row ${r.row}`} className="h-9 w-32" value={dec[r.key] ?? "skip"} onChange={(e) => setDec({ ...dec, [r.key]: e.target.value as any })}><option value="skip">Skip</option><option value="overwrite">Overwrite</option></Select> : <span className="text-muted-foreground">{r.status === "new" ? "Create draft" : "Not imported"}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {shown.length > 500 && <p className="mt-2 text-xs text-muted-foreground">Showing the first 500 of {shown.length} rows. The report lists all of them.</p>}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <Button variant="ghost" onClick={async () => save(await buildReport(rows, {}), "AEhsas import check.xlsx")}><Download className="size-4" />Download check report</Button>
              <div className="flex items-center gap-3"><span className="text-sm text-muted-foreground">{counts.new} new{overwrites ? `, ${overwrites} overwritten` : ""}</span><Button onClick={run} disabled={counts.new + overwrites === 0}>Import {counts.new + overwrites} row{counts.new + overwrites === 1 ? "" : "s"}</Button></div>
            </div>
          </Card>
        )}

        {done && (
          <Card className="p-6">
            <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 size-6 text-success" /><div><p className="text-lg font-extrabold">Import finished</p>
              <p className="mt-1 text-sm text-muted-foreground">{done.created} created as draft, {done.overwritten} overwritten, {done.skipped} skipped as duplicates, {done.failed} not imported because of errors.</p></div></div>
            <div className="mt-5 flex flex-wrap gap-2"><Button onClick={report}><Download className="size-4" />Download report</Button>
              {rows.some((r) => r.sheet === "Products") && <Button variant="secondary" onClick={() => navigate("/products")}>Go to Products</Button>}
              {rows.some((r) => r.sheet === "Materials" || r.sheet === "Components") && <Button variant="secondary" onClick={() => navigate("/materials")}>Go to Materials</Button>}
              {rows.some((r) => r.sheet === "Artisans") && <Button variant="secondary" onClick={() => navigate("/artisans")}>Go to Artisans</Button>}
              <Button variant="ghost" onClick={reset}>Import another file</Button></div>
          </Card>
        )}
      </div>
    </>
  );
}
