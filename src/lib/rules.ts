import { factsFor, kindDef } from "./materialKinds";
import type { Artisan, Claim, DB, Evidence, Passport, ProductRecord, Role, Snapshot, Version, Workspace } from "./types";

export const DECLARATION =
  "I confirm that the information in this passport is accurate to the best of my knowledge and that I am authorised to publish it on behalf of my company. I understand that AEhsas does not verify this information and that I remain responsible for it.";

export const today = () => new Date().toISOString().slice(0, 10);
export const nowIso = () => new Date().toISOString();
export const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;
export const fmtDate = (d?: string) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "None");
export const fmtDateTime = (d?: string) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "None");
export const daysFromNow = (d: string) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
export const addDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString();

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Admin", editor: "Editor", viewer: "Viewer" };
export const ASSURANCE_LABEL = { supplier: "Supplier declaration", reviewed: "Reviewed by us", independent: "Independently assured" } as const;
export const CATEGORIES = ["Dining chair", "Armchair", "Sofa", "Table", "Bed", "Storage", "Lighting", "Rug", "Textile", "Decor"];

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
    materials: r.materialIds.map((id) => db.materials.find((m) => m.id === id)).filter(Boolean).map((m) => ({ name: m!.name, type: m!.type, origin: m!.origin, composition: m!.composition || undefined, kind: kindDef(m!.kind)?.label, facts: factsFor(m!).length ? factsFor(m!) : undefined })),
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
  return { status: isReady(r) ? "ready" : "draft", reissue: false };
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
export function liveClaims(db: DB, recordId: string) {
  return db.claims.filter((c) => !c.archived && c.productIds.includes(recordId) && claimStatus(c, db) === "backed");
}
export function displayArtisans(db: DB, recordId: string) {
  const r = db.records.find((x) => x.id === recordId);
  if (!r) return [] as Artisan[];
  return r.artisanIds.map((id) => db.artisans.find((a) => a.id === id)).filter((a): a is Artisan => !!a && a.consent === "given");
}
export function claimsTouchedByExpiry(db: DB, recordId: string) {
  return db.claims.some((c) => !c.archived && c.productIds.includes(recordId) && claimStatus(c, db) === "expired");
}

export const stateLabel: Record<string, string> = { trial: "Trial", active: "Active", lapsed: "Lapsed", cancelled: "Cancelled", suspended: "Suspended" };
