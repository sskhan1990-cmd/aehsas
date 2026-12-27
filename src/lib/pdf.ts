import { jsPDF } from "jspdf";
import type { DB, Passport } from "./types";
import { fmtDate, frozenView, latest } from "./rules";

/** Builds a Compliance pack PDF from named passport versions and returns it as a data URI. */
export async function buildPackPdf(db: DB, passports: Passport[], org: string, by: string): Promise<string> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = 595, M = 48;
  let y = M;
  const line = (t: string, size = 10, bold = false, color: [number, number, number] = [42, 33, 27]) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(...color);
    for (const l of doc.splitTextToSize(t, W - M * 2) as string[]) {
      if (y > 790) { doc.addPage(); y = M; }
      doc.text(l, M, y); y += size + 5;
    }
  };
  doc.setFillColor(138, 35, 56); doc.rect(0, 0, W, 90, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.text("Compliance pack", M, 52);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(`${org}  |  Built by ${by}  |  ${fmtDate(new Date().toISOString())}`, M, 72);
  y = 120;
  line(`This pack contains ${passports.length} passport${passports.length > 1 ? "s" : ""}, each frozen at the version named below.`, 10);
  line("Data is declared by the manufacturer. AEhsas does not verify it.", 9, false, [110, 96, 84]);
  for (const p of passports) {
    const v = latest(p), s = v.snapshot;
    y += 14; line(`${s.name}  (${p.id}, ${v.n === 0 ? "draft, not published" : `version ${v.n}`})`, 14, true);
    line(v.n === 0 ? `Prepared ${fmtDate(v.publishedAt)} by ${v.signerName}, ${v.signerRole}. Not public.` : `Published ${fmtDate(v.publishedAt)} by ${v.signerName}, ${v.signerRole}`, 9, false, [110, 96, 84]);
    const rows: [string, string][] = [
      ["Product code", s.code], ...(s.gtin ? [["GTIN", s.gtin] as [string, string]] : []), ["Category", s.category], ["Production date", fmtDate(s.productionDate)], ["Dimensions", s.dimensions], ["Weight", s.weight || "Not given"],
      ["Factory", `${s.factory}, ${s.factoryCountry}`], ["Materials", s.materials.filter((m) => m.type === "material").map((m) => `${m.name}${m.composition ? `, ${m.composition}` : ""} (${m.origin})${m.facts ? ` [${m.facts.map((f) => `${f.label}: ${f.value}`).join("; ")}]` : ""}`).join("; ") || "None"], ["Components", s.materials.filter((m) => m.type === "component").map((m) => `${m.name}${m.composition ? `, ${m.composition}` : ""} (${m.origin})${m.facts ? ` [${m.facts.map((f) => `${f.label}: ${f.value}`).join("; ")}]` : ""}`).join("; ") || "None"], ["Substances of concern", s.substances],
      ["Care", s.care || "Not given"], ["Recycling", s.recycling || "Not given"], ["Repair", s.repair || "Not given"], ["Disassembly", s.disassembly || "Not given"],
    ];
    if (s.kind === "batch") rows.push(["Batch", `${s.batchCode}, quantity ${s.quantity}`]);
    for (const [k, val] of rows) line(`${k}: ${val}`, 10);
    const { claims: cl, arts } = frozenView(db, s);
    if (arts.length) line(`The people behind it: ${arts.map((a) => `${a.publicName}${a.role ? `, ${a.role}` : ""}`).join("; ")}`, 10);
    if (s.documents?.length) line(`Documents: ${s.documents.map((d) => `${d.name}${d.issuer ? `, ${d.issuer}` : ""}${d.validUntil ? `, valid to ${fmtDate(d.validUntil)}` : ""}`).join("; ")}`, 10);
    line(cl.length ? `Claims backed by valid evidence today: ${cl.map((c) => c.statement).join("; ")}` : "No claims backed by valid evidence today.", 10);
    line("Declaration: " + v.declaration, 8, false, [110, 96, 84]);
  }
  return doc.output("datauristring");
}
