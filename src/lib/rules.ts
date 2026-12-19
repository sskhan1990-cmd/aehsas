import { factsFor, kindLabel } from "./materialKinds";
import type { Artisan, Claim, DB, Evidence, Material, Passport, ProductRecord, Role, Snapshot, Version, Workspace } from "./types";

export const DECLARATION =
  "I confirm that the information in this passport is accurate to the best of my knowledge and that I am authorised to publish it on behalf of my company. I understand that AEhsas does not verify this information and that I remain responsible for it.";

export const today = () => new Date().toISOString().slice(0, 10);
export const nowIso = () => new Date().toISOString();
export const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fmtDate = (d?: string) => { if (!d) return "None"; const x = new Date(d); return `${x.getDate()} ${MON[x.getMonth()]} ${x.getFullYear()}`; };
export const fmtDateTime = (d?: string) => (d ? `${fmtDate(d)}, ${new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "None");
export const daysFromNow = (d: string) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
export const addDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString();

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Admin", editor: "Editor", viewer: "Viewer" };
export const ASSURANCE_LABEL = { supplier: "Supplier declaration", reviewed: "Reviewed by us", independent: "Independently assured" } as const;
export const CATEGORIES = ["Dining chair", "Armchair", "Sofa", "Stool", "Bench", "Table", "Desk", "Bed", "Storage", "Lighting", "Outdoor", "Rug", "Textile", "Decor", "Accessories", "Other"];

export const canEdit = (role: Role) => role !== "viewer";
export const canManage = (role: Role) => role === "owner" || role === "admin";

/** Workspace state decides what is writable. */
export function writable(ws: Workspace | undefined, role: Role) {
  if (!ws || !canEdit(role)) return false;
  return ws.state === "trial" || ws.state === "active";
}

export const guidanceRequired = (r: Pick<ProductRecord, "substances">) => r.substances !== "none";

export function readinessItems(r: ProductRecord, ws: { factoryCount: number }) {
  const items: { key: string; label: string; ok: boolean; field: string }[] = [
    { key: "name", label: "Name", ok: !!r.name.trim(), field: "name" },
    { key: "category", label: "Category", ok: !!r.category, field: "category" },
    { key: "code", label: "Product code", ok: !!r.code.trim(), field: "code" },
    { key: "date", label: "Production date", ok: !!r.productionDate, field: "productionDate" },
    { key: "dim", label: "Dimensions", ok: !!r.dimensions.trim(), field: "dimensions" },
    { key: "factory", label: "Factory", ok: !!r.factoryId, field: "factoryId" },
    { key: "mat", label: "At least one material or component", ok: r.materialIds.length > 0, field: "materialIds" },
    { key: "sub", label: "Substances of concern answer", ok: r.substances !== "" && (r.substances === "none" || !!r.substancesNote.trim()), field: "substances" },
  ];
  // With no substances of concern, care and recycling text is helpful but not required.
  if (guidanceRequired(r)) items.push(
    { key: "care", label: "Care instructions", ok: !!r.care.trim(), field: "care" },
    { key: "rec", label: "Recycling guidance", ok: !!r.recycling.trim(), field: "recycling" },
  );
  if (r.kind === "batch") {
    items.push({ key: "qty", label: "Quantity", ok: !!r.quantity.trim(), field: "quantity" });
    items.push({ key: "bc", label: "Batch code", ok: !!r.batchCode.trim(), field: "batchCode" });
  }
  void ws;
  return items;
}
/** Error text when percentages in a composition add up to more than 100. */
export const compositionError = (m: { composition?: string; facts?: Record<string, string> }) => { for (const t of [m.composition ?? "", m.facts?.fibres ?? ""]) { const n = fibreTotal(t); if (n !== null && n > 100.5) return `Percentages add up to ${Math.round(n * 10) / 10}%. They must not exceed 100%.`; } return ""; };
export interface Issue { level: "blocking" | "warning"; text: string; field?: string }
const CLAIMY = /certif|carbon.?neutral|eco.?friendly|sustainab|100\s?% recycled|\bfsc\b|\bpefc\b|organic|non.?toxic|vegan/i;
export const fibreTotal = (t: string) => { const m = [...t.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map((x) => parseFloat(x[1].replace(",", "."))); return m.length ? m.reduce((a, b) => a + b, 0) : null; };
/** Checks that compare what the manufacturer has told us in different places. */
export function checkRecord(db: DB, r: ProductRecord): Issue[] {
  const out: Issue[] = []; const linked = r.materialIds.map((id) => db.materials.find((m) => m.id === id)).filter((m): m is Material => !!m);
  for (const m of linked) {
    const f = m.facts ?? {};
    if (m.type === "component" && f.svhc === "Yes") {
      const what = f.svhcName ? `${f.svhcName}` : "a substance of concern";
      if (r.substances !== "present") out.push({ level: "blocking", field: "substances", text: `${m.name} declares ${what}${f.scip ? ` (${f.scip})` : ""}, but this product says ${r.substances === "none" ? "no substances of concern are present" : "the substances answer is not given"}. Review and answer before publishing.` });
      else if (!r.substancesNote.trim()) out.push({ level: "blocking", field: "substancesNote", text: `Name the substance. ${m.name} declares ${what}.` });
    }
    if (m.type === "component" && f.svhc === "Not known") out.push({ level: "warning", field: "materialIds", text: `${m.name}: ask the supplier whether it contains an SVHC above 0.1%.` });
    if (m.type === "component" && f.platingBan === "Yes") out.push({ level: "warning", field: "materialIds", text: `${m.name}: cadmium or hexavalent chromium plating is declared. Check REACH Annex XVII.` });
    if (m.kind === "wood" || m.kind === "panel") { if (!f.species && m.kind === "wood") out.push({ level: "warning", field: "materialIds", text: `${m.name}: timber species is missing.` }); if (!f.eudrRef) out.push({ level: "warning", field: "materialIds", text: `${m.name}: no EUDR due diligence reference. Needed for timber sold into the EU.` }); }
    if (m.kind === "leather" && !f.cr6) out.push({ level: "warning", field: "materialIds", text: `${m.name}: no chromium VI test report recorded.` });
    if (m.kind === "fabric" && f.fibres) { const t = fibreTotal(f.fibres); if (t !== null && t > 100.5) out.push({ level: "blocking", field: "materialIds", text: `${m.name}: fibre percentages add up to ${t}%. Correct the composition.` }); else if (t !== null && t < 99.5) out.push({ level: "warning", field: "materialIds", text: `${m.name}: fibre percentages add up to ${t}%, not 100%.` }); }
    if (!m.kind) out.push({ level: "warning", field: "materialIds", text: `${m.name}: choose a class so the right details are asked.` });
  }
  const live = liveClaims(db, r.id);
  const claimy = linked.filter((m) => CLAIMY.test(`${m.name} ${m.composition ?? ""}`));
  if (claimy.length && !live.length) out.push({ level: "warning", field: "materialIds", text: `${claimy.map((m) => m.name).join(", ")} ${claimy.length === 1 ? "uses" : "use"} certification or environmental wording but no live claim with evidence backs this product.` });
  for (const c of claimsFor(db, r.id).filter((c) => claimStatus(c, db) === "expired")) out.push({ level: "warning", text: `Claim "${c.statement}" has only expired evidence and is hidden from the public passport.` });
  for (const { e, via } of evidenceForRecord(db, r)) { const st = evidenceStatus(e); if (st === "expired") out.push({ level: "warning", text: `${e.name} has expired (${via.join(", ")}).` }); else if (st === "expiring") out.push({ level: "warning", text: `${e.name} expires ${fmtDate(e.validUntil)} (${via.join(", ")}).` }); }
  const sorry = r.artisanIds.map((id) => db.artisans.find((a) => a.id === id)).filter((a) => a && a.consent !== "given");
  if (sorry.length) out.push({ level: "warning", field: "artisanIds", text: `${sorry.map((a) => a!.publicName).join(", ")} ${sorry.length === 1 ? "has" : "have"} no valid consent, so will not be shown publicly.` });
  return out;
}
export const blocking = (db: DB, r: ProductRecord) => checkRecord(db, r).filter((i) => i.level === "blocking");

export const isReady = (r: ProductRecord, ws = { factoryCount: 1 }) => readinessItems(r, ws).every((i) => i.ok);

export function suggestCode(name: string, existing: string[]) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 2);
  const base = `FRN-${words.join("-") || "ITEM"}`;
  for (let i = 1; i < 1000; i++) {
    const c = `${base}-${String(i).padStart(3, "0")}`;
    if (!existing.some((e) => e.toLowerCase() === c.toLowerCase())) return c;
  }
  return base;
}

export function nextPassportId(db: DB) {
  const n = db.passports.length + 123;
  let id = `AHS-FRN-2026-${String(n).padStart(5, "0")}`;
  let k = n;
  while (db.passports.some((p) => p.id === id)) id = `AHS-FRN-2026-${String(++k).padStart(5, "0")}`;
  return id;
}

export function buildSnapshot(db: DB, r: ProductRecord): Snapshot {
  const f = db.factories.find((x) => x.id === r.factoryId);
  const org = db.workspaces.find((w) => w.id === r.wsId)?.name ?? "";
  return {
    org, name: r.name, category: r.category, code: r.code, kind: r.kind, productionDate: r.productionDate, dimensions: r.dimensions, weight: r.weight,
    factory: f?.name ?? "", factoryCountry: f?.country ?? "",
    materials: r.materialIds.map((id) => db.materials.find((m) => m.id === id)).filter(Boolean).map((m) => ({ name: m!.name, type: m!.type, origin: m!.origin, composition: m!.composition || undefined, kind: kindLabel(m!), facts: factsFor(m!).length ? factsFor(m!) : undefined })),
    substances: r.substances === "none" ? "No substances of concern" : r.substancesNote,
    care: r.care, recycling: r.recycling, repair: r.repair, disassembly: r.disassembly, quantity: r.quantity, batchCode: r.batchCode, image: r.image,
  };
}

export const FIELD_LABELS: Record<string, string> = {
  name: "Name", category: "Category", code: "Product code", productionDate: "Production date", dimensions: "Dimensions", weight: "Weight",
  factory: "Factory", factoryCountry: "Factory country", materials: "Materials and components", substances: "Substances of concern", care: "Care instructions",
  recycling: "Recycling guidance", repair: "Repair information", disassembly: "Disassembly information", quantity: "Quantity", batchCode: "Batch code", image: "Image",
};
const show = (k: string, v: unknown) => (k === "materials" ? (v as Snapshot["materials"]).map((m) => m.name).join(", ") || "None" : k === "image" ? (v ? "Image set" : "No image") : String(v || "None"));

export function diffSnapshots(a: Snapshot, b: Snapshot) {
  const out: { key: string; label: string; from: string; to: string }[] = [];
  for (const k of Object.keys(FIELD_LABELS)) {
    const av = (a as any)[k], bv = (b as any)[k];
    if (JSON.stringify(av ?? "") !== JSON.stringify(bv ?? "")) out.push({ key: k, label: FIELD_LABELS[k], from: show(k, av), to: show(k, bv) });
  }
  return out;
}
export const hashDiff = (d: { key: string; to: string }[]) => d.map((x) => `${x.key}:${x.to}`).join("|");

export const latest = (p: Passport): Version => p.versions[p.versions.length - 1];

export function passportDiff(db: DB, p: Passport) {
  const r = db.records.find((x) => x.id === p.recordId);
  if (!r) return [];
  return diffSnapshots(latest(p).snapshot, buildSnapshot(db, r));
}
export function needsReissue(db: DB, p: Passport) {
  if (p.status !== "published") return false;
  const d = passportDiff(db, p);
  if (!d.length) return false;
  return p.dismissedHash !== hashDiff(d);
}

export type RecordStatus = "draft" | "ready" | "published" | "revoked";
export function recordStatus(db: DB, r: ProductRecord): { status: RecordStatus; reissue: boolean; passport?: Passport } {
  const p = db.passports.find((x) => x.recordId === r.id);
  if (p) return { status: p.status === "revoked" ? "revoked" : "published", reissue: needsReissue(db, p), passport: p };
  return { status: isReady(r) && blocking(db, r).length === 0 ? "ready" : "draft", reissue: false };
}

export function evidenceStatus(e: Evidence): "valid" | "expiring" | "expired" {
  if (!e.validUntil) return "valid";
  const d = daysFromNow(e.validUntil);
  return d < 0 ? "expired" : d <= 30 ? "expiring" : "valid";
}
export function claimStatus(c: Claim, db: DB): "backed" | "expired" | "none" {
  const ev = c.evidenceIds.map((id) => db.evidence.find((e) => e.id === id)).filter((e): e is Evidence => !!e && !e.archived);
  if (!ev.length) return "none";
  return ev.some((e) => evidenceStatus(e) !== "expired") ? "backed" : "expired";
}
/** Claims that apply to a product: set on the product itself, or carried in by a linked material or component. */
export function claimsFor(db: DB, recordId: string) {
  const r = db.records.find((x) => x.id === recordId);
  return db.claims.filter((c) => !c.archived && (c.productIds.includes(recordId) || (!!r && (c.materialIds ?? []).some((m) => r.materialIds.includes(m)))));
}
export type EvSource = { e: Evidence; via: string[] };
/** Every document that stands behind a product: linked directly, through its materials, its factory, or its claims. */
export function evidenceForRecord(db: DB, r: ProductRecord): EvSource[] {
  const map = new Map<string, EvSource>(); const add = (e: Evidence | undefined, via: string) => { if (!e || e.archived) return; const cur = map.get(e.id) ?? { e, via: [] }; if (!cur.via.includes(via)) cur.via.push(via); map.set(e.id, cur); };
  for (const e of db.evidence) {
    if ((e.recordIds ?? []).includes(r.id)) add(e, "This product");
    for (const mid of e.materialIds ?? []) if (r.materialIds.includes(mid)) add(e, db.materials.find((m) => m.id === mid)?.name ?? "Material");
    if (r.factoryId && (e.factoryIds ?? []).includes(r.factoryId)) add(e, `Factory: ${db.factories.find((f) => f.id === r.factoryId)?.name ?? ""}`);
  }
  for (const c of claimsFor(db, r.id)) for (const id of c.evidenceIds) add(db.evidence.find((e) => e.id === id), `Claim: ${c.statement}`);
  return [...map.values()];
}
export type LinkKind = "factory" | "record" | "material";
export const evidenceKey = (k: LinkKind) => (k === "factory" ? "factoryIds" : k === "record" ? "recordIds" : "materialIds") as "factoryIds" | "recordIds" | "materialIds";
export const evidenceFor = (db: DB, k: LinkKind, id: string) => db.evidence.filter((e) => !e.archived && (e[evidenceKey(k)] ?? []).includes(id));
export const liveClaimsOld = undefined;
export function liveClaims(db: DB, recordId: string) {
  return claimsFor(db, recordId).filter((c) => claimStatus(c, db) === "backed");
}
export function displayArtisans(db: DB, recordId: string) {
  const r = db.records.find((x) => x.id === recordId);
  if (!r) return [] as Artisan[];
  return r.artisanIds.map((id) => db.artisans.find((a) => a.id === id)).filter((a): a is Artisan => !!a && a.consent === "given");
}
export function claimsTouchedByExpiry(db: DB, recordId: string) {
  return claimsFor(db, recordId).some((c) => claimStatus(c, db) === "expired");
}

export const stateLabel: Record<string, string> = { trial: "Trial", active: "Active", lapsed: "Lapsed", cancelled: "Cancelled", suspended: "Suspended" };

const USE_KEYS = ["care", "recycling", "repair", "disassembly"] as const;
const lineOf = (name: string, text: string) => `${name}: ${text.trim()}`;
/** Copies what a material says about care, recycling, repair and disassembly into the product. Adds lines for newly picked materials and takes out the lines of removed ones. Anything the user typed stays. */
export function applyMaterialsToProduct(db: DB, r: ProductRecord, nextIds: string[]): { patch: Partial<ProductRecord>; filled: string[] } {
  const get = (id: string) => db.materials.find((m) => m.id === id);
  const added = nextIds.filter((id) => !r.materialIds.includes(id)).map(get).filter(Boolean) as Material[];
  const removed = r.materialIds.filter((id) => !nextIds.includes(id)).map(get).filter(Boolean) as Material[];
  const out: Partial<ProductRecord> = { materialIds: nextIds }; const filled: string[] = [];
  for (const k of USE_KEYS) {
    let lines = (r[k] ?? "").split("\n").filter((l) => l.trim());
    for (const m of removed) { const t = m[k]?.trim(); if (t) lines = lines.filter((l) => l.trim() !== lineOf(m.name, t)); }
    let did = false;
    for (const m of added) { const t = m[k]?.trim(); if (t && !lines.some((l) => l.includes(t))) { lines.push(lineOf(m.name, t)); did = true; } }
    if (did) filled.push(k);
    const joined = lines.join("\n"); if (joined !== (r[k] ?? "")) out[k] = joined;
  }
  const flagged = added.filter((m) => m.facts?.svhc === "Yes");
  if (flagged.length) {
    const note = flagged.map((m) => lineOf(m.name, `${m.facts?.svhcName?.trim() || "Candidate List substance above 0.1%"}`)).join("\n");
    if (r.substances !== "present") { out.substances = "present"; out.substancesNote = [r.substancesNote, note].filter(Boolean).join("\n"); filled.push("substances"); }
    else if (!flagged.every((m) => (r.substancesNote ?? "").includes(m.name))) { out.substancesNote = [r.substancesNote, note].filter(Boolean).join("\n"); filled.push("substances"); }
  }
  return { patch: out, filled };
}

export const FACTORY_ROLES = ["Timber milling", "Panel cutting", "Assembly", "Upholstery", "Finishing", "Packaging"];
/** A factory can do several jobs. Older records stored one free text role, so read both shapes. */
export const factoryRoles = (f: { role?: string; roles?: string[] }): string[] => (f.roles && f.roles.length ? f.roles : (f.role ?? "").split(/,|\band\b/i).map((x) => x.trim()).filter(Boolean).map((x) => FACTORY_ROLES.find((r) => r.toLowerCase() === x.toLowerCase()) ?? x));
