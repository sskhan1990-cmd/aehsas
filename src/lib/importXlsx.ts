import type { Artisan, Material, ProductRecord } from "./types";
import { COMPONENT_KINDS, MATERIAL_KINDS, fieldsOf, kindDef, kindLabel, pruneFacts, type KindDef } from "./materialKinds";
import { gtinError, nowIso, qtyValid, suggestCode } from "./rules";
import { newId } from "./store";

export type SheetName = "Products" | "Materials" | "Components" | "Artisans";
export const SHEETS: SheetName[] = ["Products", "Materials", "Components", "Artisans"];
export interface Col { id: string; header: string; required?: boolean; options?: string[]; width?: number; hint?: string; group?: string }

const VIS = ["Name only", "Name and photo", "Name, photo and video"];
const VIS_MAP: Record<string, Artisan["visibility"]> = { "Name only": "name", "Name and photo": "photo", "Name, photo and video": "all" };
const SUBST = ["None present", "Present"];

const kindCols = (defs: KindDef[], type: "material" | "component"): Col[] => defs.flatMap((d) => d.fields.filter(() => d.value !== "other").map((f) => ({ id: `f:${d.value}:${f.key}`, header: `${d.label}: ${f.label}`, options: f.options, hint: f.hint, group: d.label, width: 24 })));
const commonComponentCols = (): Col[] => fieldsOf({ kind: "other", type: "component" }).map((f) => ({ id: `c:${f.key}`, header: f.label, options: f.options, hint: f.hint, group: f.group, width: 24 }));

export const COLS: Record<SheetName, Col[]> = {
  Products: [
    { id: "code", header: "Product code", required: true, width: 18, hint: "Unique. Letters, numbers and dashes." },
    { id: "name", header: "Name", required: true, width: 26 },
    { id: "kind", header: "Type", options: ["Product", "Batch"], width: 12, hint: "Leave blank for Product." },
    { id: "category", header: "Category", required: true, width: 20 },
    { id: "productionDate", header: "Production date", width: 16, hint: "Use YYYY-MM-DD, for example 2026-03-14." },
    { id: "dimensions", header: "Dimensions", width: 18 },
    { id: "weight", header: "Weight", width: 12 },
    { id: "factory", header: "Factory", width: 22, hint: "Must match a factory already in AEhsas, exactly." },
    { id: "materials", header: "Materials and components", width: 34, hint: "Names separated by a semicolon. Each must exist in your Materials list or on the Materials or Components tab of this file." },
    { id: "artisans", header: "Artisans", width: 24, hint: "Public names or internal codes separated by a semicolon." },
    { id: "substances", header: "Substances of concern", options: SUBST, width: 20 },
    { id: "substancesNote", header: "Which substances", width: 24, hint: "Needed when substances are present." },
    { id: "care", header: "Care instructions", width: 30 },
    { id: "recycling", header: "Recycling guidance", width: 30 },
    { id: "repair", header: "Repair information", width: 30 },
    { id: "disassembly", header: "Disassembly information", width: 30 },
    { id: "quantity", header: "Quantity", width: 12 },
    { id: "gtin", header: "GTIN", width: 18, hint: "Optional. 8, 12, 13 or 14 digits." },
    { id: "batchCode", header: "Batch code", width: 16, hint: "Needed when Type is Batch." },
    { id: "notes", header: "Internal notes", width: 26 },
  ],
  Materials: [
    { id: "name", header: "Name", required: true, width: 26 },
    { id: "class", header: "Material class", required: true, options: MATERIAL_KINDS.map((k) => k.label), width: 26 },
    { id: "classOther", header: "Other class, typed", width: 20, hint: "Only when the class is Other." },
    { id: "origin", header: "Origin", width: 16, hint: "Country." },
    { id: "composition", header: "Composition", width: 30 },
    ...kindCols(MATERIAL_KINDS, "material"),
  ],
  Components: [
    { id: "name", header: "Name", required: true, width: 26 },
    { id: "class", header: "Component class", required: true, options: COMPONENT_KINDS.map((k) => k.label), width: 30 },
    { id: "classOther", header: "Other class, typed", width: 20, hint: "Only when the class is Other." },
    { id: "origin", header: "Origin", width: 16, hint: "Country." },
    { id: "composition", header: "Made of", width: 26, hint: "The base material." },
    ...commonComponentCols(),
    ...kindCols(COMPONENT_KINDS, "component"),
  ],
  Artisans: [
    { id: "publicName", header: "Public name", required: true, width: 24 },
    { id: "code", header: "Internal code", required: true, width: 16, hint: "Unique, for example ART-0007." },
    { id: "role", header: "Role", width: 22 },
    { id: "factory", header: "Factory", width: 22, hint: "Must match a factory already in AEhsas, exactly." },
    { id: "story", header: "Story", width: 40 },
    { id: "visibility", header: "Visibility on public passports", options: VIS, width: 26 },
  ],
};

const EXAMPLES: Record<SheetName, Record<string, string>> = {
  Products: { code: "EXAMPLE-001", name: "Alba dining chair", kind: "Product", category: "Dining chair", productionDate: "2026-03-14", dimensions: "46 x 52 x 84 cm", weight: "5.2 kg", materials: "FSC oak, solid; Brass fitting set", substances: "None present" },
  Materials: { name: "EXAMPLE oak, solid", class: "Wood", origin: "Portugal", composition: "100% solid oak", "f:wood:species": "Quercus robur", "f:wood:coc": "FSC 100%" },
  Components: { name: "EXAMPLE concealed hinge", class: "Hinges", origin: "Austria", composition: "Nickel plated steel", "c:supplier": "Blum", "c:partNo": "71B3550", "c:svhc": "No" },
  Artisans: { publicName: "EXAMPLE Joao", code: "EXAMPLE-ART", role: "Master carpenter", visibility: "Name only" },
};

const READ_ME = [
  "AEhsas import template",
  "",
  "How to use it",
  "1. Fill only the tabs you need: Products, Materials, Components, Artisans. Leave the others empty.",
  "2. Row 1 is the header. Do not rename, move or delete columns. Columns marked * are required.",
  "3. Grey rows starting with EXAMPLE show the format. You can delete them. They are ignored on upload.",
  "4. Pick from the dropdowns where you see them. Typing something else is flagged on upload.",
  "5. Upload the file in AEhsas. You will see a preview with every problem before anything is saved.",
  "",
  "Rules",
  "A product's Materials and components cell holds names separated by a semicolon. They must exist in AEhsas or in this file.",
  "Everything is imported as a Draft. Nothing is published by an upload.",
  "Photos, videos, evidence files and artisan consent cannot be uploaded here. Add them in AEhsas after the import.",
  "Imported artisans have no recorded consent, so they are not shown publicly until consent is recorded.",
  "If a product code, material name or artisan code already exists, you choose in the preview to skip it or overwrite it.",
  "When overwriting, empty cells never erase existing data. Only filled cells are applied.",
  "Dates use YYYY-MM-DD. Limit: 2000 rows per tab and 5 MB per file.",
];

export interface Lookups { factories: string[] }

async function xl() { const m: any = await import("exceljs"); return m.default ?? m; }
const colLetter = (n: number) => { let s = ""; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };

export async function buildTemplate(look: Lookups): Promise<Blob> {
  const ExcelJS = await xl(); const wb = new ExcelJS.Workbook(); wb.creator = "AEhsas"; wb.created = new Date();
  const rm = wb.addWorksheet("Read me", { properties: { tabColor: { argb: "FF8A2338" } } });
  rm.getColumn(1).width = 120;
  READ_ME.forEach((t, i) => { const c = rm.getCell(i + 1, 1); c.value = t; c.alignment = { wrapText: true, vertical: "top" }; if (i === 0) c.font = { bold: true, size: 16, color: { argb: "FF131209" } }; else if (t === "How to use it" || t === "Rules") c.font = { bold: true, size: 12 }; });
  let rr = READ_ME.length + 2; rm.getCell(rr, 1).value = "Column guide"; rm.getCell(rr, 1).font = { bold: true, size: 12 };
  for (const sh of SHEETS) { for (const c of COLS[sh]) if (c.hint || c.required) { rr += 1; const cell = rm.getCell(rr, 1); cell.value = `${sh}, ${c.header}${c.required ? " (required)" : ""}${c.hint ? `: ${c.hint}` : ""}`; cell.alignment = { wrapText: true, vertical: "top" }; } }
  const lists = wb.addWorksheet("Lists", { state: "hidden" });
  const listRef = new Map<string, string>(); let lc = 0;
  const ref = (name: string, values: string[]) => {
    if (listRef.has(name)) return listRef.get(name)!;
    lc += 1; lists.getCell(1, lc).value = name; values.forEach((v, i) => { lists.getCell(i + 2, lc).value = v; });
    const r = `Lists!$${colLetter(lc)}$2:$${colLetter(lc)}$${Math.max(2, values.length + 1)}`; listRef.set(name, r); return r;
  };
  const navy = "FF131209";
  for (const sh of SHEETS) {
    const ws = wb.addWorksheet(sh, { views: [{ state: "frozen", ySplit: 1, xSplit: 1 }] });
    const cols = COLS[sh];
    cols.forEach((c, i) => {
      const cell = ws.getCell(1, i + 1); cell.value = c.required ? `${c.header} *` : c.header;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } }; cell.alignment = { vertical: "middle", wrapText: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: c.required ? "FF8A2338" : navy } };
      ws.getColumn(i + 1).width = c.width ?? 18;
      const ex = EXAMPLES[sh][c.id]; const ec = ws.getCell(2, i + 1); ec.value = ex ?? ""; ec.font = { italic: true, color: { argb: "FF6F7B92" } }; ec.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF3FB" } };
      const opts = c.id === "factory" ? look.factories : c.options;
      if (opts && opts.length) {
        const r = ref(c.id === "factory" ? "Factories" : `${sh}:${c.id}`, opts);
        for (let row = 3; row <= 1002; row++) ws.getCell(row, i + 1).dataValidation = { type: "list", allowBlank: true, formulae: [r], showErrorMessage: true, errorStyle: c.id === "factory" ? "warning" : "stop", errorTitle: "Pick from the list", error: "Please choose one of the listed values." };
      }
    });
    ws.getRow(1).height = 36;
  }
  const buf = await wb.xlsx.writeBuffer(); return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

// ---------- parsing ----------
type Raw = Record<string, string>;
export interface ParsedSheet { sheet: SheetName; rows: { row: number; v: Raw }[]; notes: string[]; fatal?: string }
const norm = (s: string) => s.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const txt = (v: any): string => {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") { if (Array.isArray(v.richText)) return v.richText.map((x: any) => x.text).join("").trim(); if ("result" in v) return txt(v.result); if ("text" in v) return txt(v.text); return ""; }
  return String(v).trim();
};

export async function parseFile(file: File): Promise<ParsedSheet[]> {
  if (file.size > 5 * 1024 * 1024) throw new Error("This file is larger than 5 MB. Split it into smaller files.");
  if (!/\.xlsx$/i.test(file.name)) throw new Error("Please upload an .xlsx file. Use the template from this page.");
  const ExcelJS = await xl(); const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(await file.arrayBuffer()); } catch { throw new Error("This file could not be read. Download the template again and paste your data into it."); }
  const out: ParsedSheet[] = [];
  for (const sh of SHEETS) {
    const ws = wb.worksheets.find((w: any) => w.name.trim().toLowerCase() === sh.toLowerCase());
    if (!ws) continue;
    const cols = COLS[sh]; const byHeader = new Map(cols.map((c) => [norm(c.header), c.id])); const index: Record<number, string> = {}; const notes: string[] = [];
    ws.getRow(1).eachCell({ includeEmpty: false }, (cell: any, n: number) => { const h = txt(cell.value); const id = byHeader.get(norm(h)); if (id) index[n] = id; else if (h) notes.push(`Column "${h}" is not part of the template and was ignored.`); });
    const found = new Set(Object.values(index)); const missing = cols.filter((c) => c.required && !found.has(c.id)).map((c) => c.header);
    const rows: ParsedSheet["rows"] = [];
    if (missing.length) { out.push({ sheet: sh, rows, notes, fatal: `Required columns are missing: ${missing.join(", ")}. Download the template again.` }); continue; }
    const last = Math.min(ws.rowCount, 2001);
    for (let r = 2; r <= last; r++) {
      const v: Raw = {}; let any = false;
      for (const [n, id] of Object.entries(index)) { const t = txt(ws.getCell(r, Number(n)).value); if (t) { v[id] = t; any = true; } }
      if (!any) continue; const first = Object.values(v)[0] ?? "";
      if (/^example/i.test(first)) continue;
      rows.push({ row: r, v });
    }
    if (ws.rowCount > 2001) notes.push("Only the first 2000 rows were read.");
    out.push({ sheet: sh, rows, notes });
  }
  return out;
}

// ---------- validation ----------
export interface Existing { records: ProductRecord[]; materials: Material[]; artisans: Artisan[]; factories: { id: string; name: string }[]; wsId: string; statusOf: (r: ProductRecord) => string }
export type Row = {
  key: string; sheet: SheetName; row: number; label: string; status: "new" | "duplicate" | "error"; errors: string[]; warnings: string[];
  note?: string; existingId?: string; table?: "records" | "materials" | "artisans"; item?: any; provided?: any;
};
const eq = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const pick = (val: string, opts: string[]) => opts.find((o) => eq(o, val));
const parseDate = (s: string): string | null => {
  if (!s) return ""; let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); let y: number, mo: number, d: number;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } else if ((m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/))) { d = +m[1]; mo = +m[2]; y = +m[3]; } else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d)); if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};
const list = (s?: string) => (s ?? "").split(/[;\n]/).map((x) => x.trim()).filter(Boolean);

export function validate(parsed: ParsedSheet[], ex: Existing): Row[] {
  const out: Row[] = []; const get = (sh: SheetName) => parsed.find((p) => p.sheet === sh);
  const mkKey = (sh: string, row: number) => `${sh}:${row}`;
  // names resolvable from products: key = lowercase name -> ids (existing plus new in file)
  const nameIds = new Map<string, string[]>(); const addName = (n: string, id: string) => { const k = n.trim().toLowerCase(); const a = nameIds.get(k) ?? []; if (!a.includes(id)) nameIds.set(k, [...a, id]); };
  ex.materials.filter((m) => !m.archived).forEach((m) => addName(m.name, m.id));
  const artRefs = new Map<string, string[]>(); const addArt = (k: string, id: string) => { const key = k.trim().toLowerCase(); const a = artRefs.get(key) ?? []; if (!a.includes(id)) artRefs.set(key, [...a, id]); };
  ex.artisans.filter((a) => !a.archived).forEach((a) => { addArt(a.publicName, a.id); addArt(a.code, a.id); });
  const factoryId = (n: string) => ex.factories.find((f) => eq(f.name, n))?.id;

  // MATERIALS and COMPONENTS
  for (const sh of ["Materials", "Components"] as const) {
    const ps = get(sh); if (!ps) continue; const type = sh === "Materials" ? "material" : "component"; const defs = type === "material" ? MATERIAL_KINDS : COMPONENT_KINDS;
    const seen = new Map<string, number>();
    for (const { row, v } of ps.rows) {
      const errors: string[] = []; const warnings: string[] = []; const name = v.name ?? "";
      if (!name) errors.push("Name is required.");
      let def: KindDef | undefined;
      if (!v.class) errors.push("Class is required."); else { def = defs.find((d) => eq(d.label, v.class)); if (!def) errors.push(`"${v.class}" is not a ${type} class. Pick one from the dropdown.`); }
      if (def?.value === "other" && !v.classOther) warnings.push("Class is Other but no text was typed in Other class.");
      if (def && def.value !== "other" && v.classOther) warnings.push("Other class text was ignored because the class is not Other.");
      const facts: Record<string, string> = {};
      const probe = def ? { kind: def.value, type: type as "material" | "component" } : null;
      const valid = probe ? new Map(fieldsOf(probe).map((f) => [f.key, f])) : new Map();
      const ignored: string[] = [];
      for (const [id, val] of Object.entries(v)) {
        let key = ""; let owner = "";
        if (id.startsWith("f:")) { const [, k, fk] = id.split(":"); owner = k; key = fk; if (def && k !== def.value) { ignored.push(COLS[sh].find((c) => c.id === id)?.header ?? id); continue; } }
        else if (id.startsWith("c:")) key = id.slice(2); else continue;
        const f = valid.get(key); if (!f) { if (def) ignored.push(COLS[sh].find((c) => c.id === id)?.header ?? id); continue; }
        if (f.options) { const o = pick(val, f.options); if (!o) { errors.push(`${f.label}: "${val}" is not an allowed choice (${f.options.join(", ")}).`); continue; } facts[key] = o; } else facts[key] = val; void owner;
      }
      if (ignored.length) warnings.push(`Not used for this class and ignored: ${ignored.slice(0, 4).join(", ")}${ignored.length > 4 ? " and more" : ""}.`);
      const dupKey = `${type}:${name.toLowerCase()}`;
      if (name && seen.has(dupKey)) errors.push(`Appears twice in this tab (first on row ${seen.get(dupKey)}).`); else if (name) seen.set(dupKey, row);
      const existing = name ? ex.materials.find((m) => m.type === type && eq(m.name, name)) : undefined;
      const provided = { name, type, origin: v.origin, composition: v.composition, kind: def?.value, kindOther: def?.value === "other" ? v.classOther : "", facts: def ? pruneFacts({ kind: def.value, type }, facts) : {} };
      const status: Row["status"] = errors.length ? "error" : existing ? "duplicate" : "new";
      const id = existing?.id ?? newId("m");
      const item: Material = { id, wsId: ex.wsId, name, type, origin: v.origin ?? "", composition: v.composition ?? "", kind: def?.value, kindOther: provided.kindOther, facts: provided.facts, updatedAt: nowIso() };
      const r: Row = { key: mkKey(sh, row), sheet: sh, row, label: name || "(no name)", status, errors, warnings, existingId: existing?.id, table: "materials", item, provided };
      if (existing) r.note = `Already in your library${existing.kind ? ` as ${kindLabel(existing) ?? "class not set"}` : ""}.`;
      out.push(r); if (!errors.length) addName(name, id);
    }
  }
  // ARTISANS
  const ap = get("Artisans");
  if (ap) {
    const seen = new Map<string, number>();
    for (const { row, v } of ap.rows) {
      const errors: string[] = []; const warnings: string[] = []; const name = v.publicName ?? ""; const code = v.code ?? "";
      if (!name) errors.push("Public name is required."); if (!code) errors.push("Internal code is required.");
      let vis: Artisan["visibility"] | undefined;
      if (v.visibility) { const o = pick(v.visibility, VIS); if (!o) errors.push(`Visibility "${v.visibility}" is not an allowed choice (${VIS.join(", ")}).`); else vis = VIS_MAP[o]; }
      let fid = ""; if (v.factory) { fid = factoryId(v.factory) ?? ""; if (!fid) errors.push(`Factory "${v.factory}" does not exist. Add it under Factories first.`); }
      if (code && seen.has(code.toLowerCase())) errors.push(`Code appears twice in this tab (first on row ${seen.get(code.toLowerCase())}).`); else if (code) seen.set(code.toLowerCase(), row);
      const existing = code ? ex.artisans.find((a) => eq(a.code, code)) : undefined;
      const id = existing?.id ?? newId("a");
      const item: Artisan = { id, wsId: ex.wsId, publicName: name, code, role: v.role ?? "", factoryId: fid, story: v.story ?? "", consent: "none", visibility: vis ?? "name" };
      const provided = { publicName: name, code, role: v.role, factoryId: v.factory ? fid : undefined, story: v.story, visibility: vis };
      const r: Row = { key: mkKey("Artisans", row), sheet: "Artisans", row, label: name || code || "(no name)", status: errors.length ? "error" : existing ? "duplicate" : "new", errors, warnings, existingId: existing?.id, table: "artisans", item, provided };
      if (existing) r.note = `Code already used by ${existing.publicName}.`;
      if (!existing && !errors.length) warnings.push("No consent recorded. Not shown publicly until you record it.");
      out.push(r); if (!errors.length) { addArt(code, id); addArt(name, id); }
    }
  }
  // PRODUCTS (last, so they can reference rows above)
  const pp = get("Products");
  if (pp) {
    const seen = new Map<string, number>(); const taken = ex.records.map((r) => r.code);
    for (const { row, v } of pp.rows) {
      const errors: string[] = []; const warnings: string[] = [];
      const code = v.code ?? ""; const name = v.name ?? ""; const category = v.category ?? "";
      if (!code) errors.push("Product code is required."); if (!name) errors.push("Name is required."); if (!category) errors.push("Category is required.");
      let kind: "product" | "batch" = "product"; if (v.kind) { const o = pick(v.kind, ["Product", "Batch"]); if (!o) errors.push(`Type "${v.kind}" must be Product or Batch.`); else kind = o === "Batch" ? "batch" : "product"; }
      let date = ""; if (v.productionDate) { const d = parseDate(v.productionDate); if (d === null) errors.push(`Production date "${v.productionDate}" is not a valid date. Use YYYY-MM-DD.`); else date = d; }
      let fid = ""; if (v.factory) { fid = factoryId(v.factory) ?? ""; if (!fid) errors.push(`Factory "${v.factory}" does not exist. Add it under Factories first.`); }
      const materialIds: string[] = []; for (const n of list(v.materials)) { const ids = nameIds.get(n.toLowerCase()); if (!ids) errors.push(`"${n}" is not in your Materials list or in this file.`); else if (ids.length > 1) errors.push(`"${n}" matches more than one item. Make the names unique.`); else materialIds.push(ids[0]); }
      const artisanIds: string[] = []; for (const n of list(v.artisans)) { const ids = artRefs.get(n.toLowerCase()); if (!ids) errors.push(`Artisan "${n}" does not exist.`); else if (ids.length > 1) errors.push(`Artisan "${n}" matches more than one person. Use the internal code.`); else artisanIds.push(ids[0]); }
      let substances: "" | "none" | "present" = ""; if (v.substances) { const o = pick(v.substances, SUBST); if (!o) errors.push(`Substances of concern must be ${SUBST.join(" or ")}.`); else substances = o === "Present" ? "present" : "none"; }
      if (substances === "present" && !v.substancesNote) warnings.push("Substances are present but none are named. Add this before publishing.");
      if (v.gtin) { const ge = gtinError(v.gtin); if (ge) errors.push(`GTIN "${v.gtin}". ${ge}`); }
      if (v.quantity && !qtyValid(v.quantity)) errors.push(`Quantity "${v.quantity}" must be a whole number above zero.`);
      if (kind === "batch" && !v.batchCode) warnings.push("Type is Batch but there is no batch code. Add it before publishing.");
      if (code && seen.has(code.toLowerCase())) errors.push(`Code appears twice in this tab (first on row ${seen.get(code.toLowerCase())}).`); else if (code) seen.set(code.toLowerCase(), row);
      const existing = code ? ex.records.find((r) => eq(r.code, code)) : undefined; void taken;
      const id = existing?.id ?? newId("r");
      const item: ProductRecord = {
        id, wsId: ex.wsId, kind, name, category, code: code || suggestCode(name, []), productionDate: date, dimensions: v.dimensions ?? "", weight: v.weight ?? "", factoryId: fid, materialIds, substances, substancesNote: v.substancesNote ?? "",
        care: v.care ?? "", recycling: v.recycling ?? "", repair: v.repair ?? "", disassembly: v.disassembly ?? "", quantity: v.quantity ?? "", batchCode: v.batchCode ?? "", gtin: v.gtin?.replace(/[\s-]/g, "") || undefined, artisanIds, notes: v.notes ?? "", updatedAt: nowIso(),
      };
      const provided: Partial<ProductRecord> = {
        name, category, kind: v.kind ? kind : undefined, productionDate: v.productionDate ? date : undefined, dimensions: v.dimensions, weight: v.weight, factoryId: v.factory ? fid : undefined, materialIds: v.materials ? materialIds : undefined,
        artisanIds: v.artisans ? artisanIds : undefined, substances: v.substances ? substances : undefined, substancesNote: v.substancesNote, care: v.care, recycling: v.recycling, repair: v.repair, disassembly: v.disassembly, quantity: v.quantity, batchCode: v.batchCode, gtin: v.gtin ? v.gtin.replace(/[\s-]/g, "") : undefined, notes: v.notes,
      };
      const r: Row = { key: mkKey("Products", row), sheet: "Products", row, label: name || code || "(no name)", status: errors.length ? "error" : existing ? "duplicate" : "new", errors, warnings, existingId: existing?.id, table: "records", item, provided };
      if (existing) { const st = ex.statusOf(existing); r.note = `Code already used by "${existing.name}" (${st}).${st.startsWith("Published") ? " Overwriting will mark its passport as needing reissue." : ""}`; }
      out.push(r);
    }
  }
  return out;
}

/** Build the final record for a row given the user's decision. Null means do not write. */
export function finalize(row: Row, decision: "skip" | "overwrite", ex: Existing): { table: "records" | "materials" | "artisans"; item: any } | null {
  if (row.status === "error" || !row.table) return null;
  if (row.status === "new") return { table: row.table, item: row.item };
  if (decision !== "overwrite") return null;
  const cur: any = (ex[row.table] as any[]).find((x) => x.id === row.existingId); if (!cur) return null;
  const merged: any = { ...cur };
  for (const [k, val] of Object.entries(row.provided ?? {})) { if (val === undefined || val === "") continue; if (k === "facts") merged.facts = { ...(cur.facts ?? {}), ...(val as object) }; else if (Array.isArray(val) && !val.length) continue; else merged[k] = val; }
  if (row.table === "materials") merged.facts = pruneFacts({ kind: merged.kind, type: merged.type }, merged.facts);
  return { table: row.table, item: merged };
}

export async function buildReport(rows: Row[], outcome: Record<string, string>): Promise<Blob> {
  const ExcelJS = await xl(); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("Import report");
  ws.columns = [{ header: "Tab", width: 14 }, { header: "Row", width: 7 }, { header: "Name", width: 30 }, { header: "Result", width: 26 }, { header: "Problems", width: 70 }, { header: "Warnings", width: 70 }, { header: "Note", width: 50 }];
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }; ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF131209" } }; ws.views = [{ state: "frozen", ySplit: 1 }];
  rows.forEach((r) => ws.addRow([r.sheet, r.row, r.label, outcome[r.key] ?? (r.status === "error" ? "Not imported (errors)" : "Not imported"), r.errors.join(" "), r.warnings.join(" "), r.note ?? ""]));
  const buf = await wb.xlsx.writeBuffer(); return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

// ---------- any spreadsheet, matched by AI ----------
export type Grid = { name: string; rows: string[][] }[];
export interface MapSheet { source: string; target: SheetName | "skip"; headerRow: number; reason?: string; derived?: { row: number; to: string; value: string }[]; columns: { index: number; to: string; confidence: "high" | "medium" | "low"; valueMap?: Record<string, string> }[] }
export interface MapResult { sheets: MapSheet[]; notes?: string[] }
/** A yes or no column some sheets have to tell parts from raw materials. Rows marked Yes move to the Components tab. */
export const IS_COMPONENT = "__isComponent";

export async function readGrid(file: File): Promise<Grid> {
  if (file.size > 5 * 1024 * 1024) throw new Error("This file is larger than 5 MB. Split it into smaller files.");
  if (!/\.xlsx$/i.test(file.name)) throw new Error("Please upload an .xlsx file. In Excel, choose Save as and pick Excel Workbook.");
  const ExcelJS = await xl(); const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(await file.arrayBuffer()); } catch { throw new Error("This file could not be read. Save it again as an Excel Workbook and retry."); }
  const grid: Grid = [];
  for (const ws of wb.worksheets as any[]) {
    const rows: string[][] = []; const last = Math.min(ws.rowCount, 2001); const cols = Math.min(ws.columnCount, 40);
    for (let r = 1; r <= last; r++) { const row: string[] = []; for (let c = 1; c <= cols; c++) row.push(txt(ws.getCell(r, c).value)); rows.push(row); }
    if (rows.some((r) => r.some(Boolean))) grid.push({ name: ws.name, rows });
  }
  return grid;
}

const clip = (s: string) => (s.length > 60 ? `${s.slice(0, 60)}...` : s);
/** What the AI sees of the upload. A preview and the distinct values per column, never the whole file. */
export function gridPayload(grid: Grid) {
  return grid.slice(0, 8).map((g) => {
    const width = Math.max(...g.rows.map((r) => r.length), 0); const distinct: Record<number, string[]> = {};
    for (let c = 0; c < width; c++) { const set = new Set<string>(); for (const r of g.rows) { const v = r[c]; if (v && set.size < 25) set.add(clip(v)); } distinct[c] = [...set]; }
    const preview = g.rows.slice(0, 25).map((r) => { let e = r.length; while (e > 0 && !r[e - 1]) e--; return r.slice(0, e).map(clip); });
    return { name: g.name, totalRows: g.rows.length, preview, distinct };
  });
}
/** The columns the AI may choose from. Material and component detail columns are left out, they can be added by hand later. */
export function targetsPayload() {
  const slim = (s: SheetName) => COLS[s].filter((c) => !c.id.startsWith("f:") && !c.id.startsWith("c:")).map((c) => ({ id: c.id, header: c.header, required: !!c.required, options: c.options, hint: c.hint }));
  const mat = slim("Materials"); mat.push({ id: IS_COMPONENT, header: "Is this a bought-in part such as a hinge? (Yes or No)", required: false, options: ["Yes", "No"], hint: "Only if the sheet lists raw materials and parts together." });
  return { Products: slim("Products"), Materials: mat, Components: slim("Components"), Artisans: slim("Artisans") };
}
export const targetColumns = (t: SheetName) => { const c = COLS[t].filter((x) => !x.id.startsWith("f:") && !x.id.startsWith("c:")).map((x) => ({ id: x.id, header: x.header })); return t === "Materials" ? [...c, { id: IS_COMPONENT, header: "Is it a bought-in part?" }] : c; };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export function applyMapping(grid: Grid, map: MapResult): ParsedSheet[] {
  const out = new Map<SheetName, ParsedSheet>();
  const sheet = (s: SheetName) => { let p = out.get(s); if (!p) { p = { sheet: s, rows: [], notes: [] }; out.set(s, p); } return p; };
  for (const m of map.sheets) {
    if (m.target === "skip" || !SHEETS.includes(m.target)) continue;
    const g = grid.find((x) => x.name === m.source); if (!g) continue;
    const target = sheet(m.target); const ok = new Set(COLS[m.target].map((c) => c.id)); if (m.target === "Materials") ok.add(IS_COMPONENT);
    const used: { i: number; id: string; vm?: Record<string, string> }[] = []; const seen = new Set<string>();
    for (const c of m.columns) {
      if (!ok.has(c.to)) continue;
      if (seen.has(c.to)) { target.notes.push(`Column ${c.index + 1} of "${m.source}" was not used because another column already fills the same field.`); continue; }
      seen.add(c.to); used.push({ i: c.index, id: c.to, vm: c.valueMap });
    }
    const dv = new Map<string, string>(); const derivedIds = new Set<string>();
    for (const d of m.derived ?? []) if (ok.has(d.to) && d.value) { dv.set(`${d.row}|${d.to}`, d.value); derivedIds.add(d.to); }
    const missing = COLS[m.target].filter((c) => c.required && !seen.has(c.id) && !derivedIds.has(c.id)).map((c) => c.header);
    if (missing.length) { target.fatal = `${m.source}: no column matches ${missing.join(", ")}. Choose one in the match list above.`; continue; }
    const hr = Math.max(1, m.headerRow || 1); const derivedUsed = new Set<string>();
    for (let r = hr; r < g.rows.length; r++) {
      const v: Raw = {}; let any = false;
      for (const u of used) {
        let t = (g.rows[r][u.i] ?? "").trim(); if (!t) continue;
        if (u.vm) { const hit = Object.entries(u.vm).find(([k]) => same(k, t)); if (hit) t = hit[1]; }
        v[u.id] = t; any = true;
      }
      if (!any) continue;
      for (const id of derivedIds) if (v[id] === undefined && dv.has(`${r + 1}|${id}`)) { v[id] = dv.get(`${r + 1}|${id}`)!; derivedUsed.add(id); }
      if (v[IS_COMPONENT] !== undefined) { const comp = same(v[IS_COMPONENT], "yes"); delete v[IS_COMPONENT]; (comp ? sheet("Components") : target).rows.push({ row: r + 1, v }); } else target.rows.push({ row: r + 1, v });
    }
    for (const id of derivedUsed) target.notes.push(`AEhsas AI worked out "${COLS[m.target].find((c) => c.id === id)?.header}" from each row in "${m.source}". Check those rows in the preview.`);
  }
  return [...out.values()];
}
