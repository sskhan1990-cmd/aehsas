import type { Artisan, ArtisanConsent, ArtisanMedia, BatchArtisan, ComplianceExport, Batch, Claim, ClaimEvidence, Component, Evidence, Material, PassportVersion, Product, Status, Supplier } from "./types";

export interface Tables {
  products: Product[]; suppliers: Supplier[]; materials: Material[]; components: Component[];
  evidence: Evidence[]; claims: Claim[]; claimEvidence: ClaimEvidence[]; batches: Batch[]; versions: PassportVersion[];
  artisans: Artisan[]; consents: ArtisanConsent[]; media: ArtisanMedia[]; batchArtisans: BatchArtisan[]; exports: ComplianceExport[];
}

export const shortId = (prefix: string, id: string) => `${prefix}-${id.slice(0, 4).toUpperCase()}`;

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export function evidenceIsValid(e: Evidence | undefined) {
  if (!e || e.status !== "verified") return false;
  return !e.expires_on || new Date(e.expires_on) >= new Date(new Date().toDateString());
}

/** A claim counts as backed only if it is verified and at least one linked evidence file is verified and in date. */
export function claimIsBacked(c: Claim, t: Tables) {
  if (c.status !== "verified") return false;
  return t.claimEvidence.some((ce) => ce.claim_id === c.id && evidenceIsValid(t.evidence.find((e) => e.id === ce.evidence_id)));
}

/** Readiness out of 100: has components, components fully linked, materials verified, a backed claim exists. */
export function productCompleteness(p: Product, t: Tables) {
  const comps = t.components.filter((c) => c.product_id === p.id);
  if (comps.length === 0) return 0;
  const linked = comps.every((c) => c.material_id && c.supplier_id) ? 25 : 0;
  const mats = comps.map((c) => t.materials.find((m) => m.id === c.material_id));
  const verified = mats.filter((m) => m?.status === "verified").length / comps.length;
  const backed = t.claims.some((c) => (c.product_id === p.id || c.product_id === null) && claimIsBacked(c, t)) ? 25 : 0;
  return Math.round(25 + linked + verified * 25 + backed);
}

export function batchStatus(b: Batch, t: Tables): Status {
  return t.versions.some((v) => v.batch_id === b.id) ? "published" : "draft";
}

export function orgCompleteness(t: Tables) {
  const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));
  return [
    { name: "Products", value: t.products.length ? Math.round(t.products.reduce((s, p) => s + productCompleteness(p, t), 0) / t.products.length) : 0 },
    { name: "Suppliers", value: pct(t.suppliers.filter((s) => s.status === "verified").length, t.suppliers.length) },
    { name: "Materials", value: pct(t.materials.filter((s) => s.status === "verified").length, t.materials.length) },
    { name: "Evidence", value: pct(t.evidence.filter((e) => evidenceIsValid(e)).length, t.evidence.length) },
    { name: "Claims", value: pct(t.claims.filter((c) => claimIsBacked(c, t)).length, t.claims.length) },
  ];
}

export function alerts(t: Tables) {
  const soon = Date.now() + 30 * 86400000;
  const out: { id: string; label: string; severity: "high" | "medium"; to: "evidence" | "claims" | "materials" | "components" }[] = [];
  const expiring = t.evidence.filter((e) => e.expires_on && new Date(e.expires_on).getTime() < soon).length;
  if (expiring) out.push({ id: "exp", label: `${expiring} certificate${expiring > 1 ? "s" : ""} expired or expiring in 30 days`, severity: "medium", to: "evidence" });
  const unbacked = t.claims.filter((c) => !claimIsBacked(c, t)).length;
  if (unbacked) out.push({ id: "claims", label: `${unbacked} claim${unbacked > 1 ? "s" : ""} without verified, in-date evidence`, severity: "high", to: "claims" });
  const mats = t.materials.filter((m) => m.status !== "verified").length;
  if (mats) out.push({ id: "mats", label: `${mats} material${mats > 1 ? "s" : ""} not yet verified`, severity: "medium", to: "materials" });
  const bare = t.products.filter((p) => !t.components.some((c) => c.product_id === p.id)).length;
  if (bare) out.push({ id: "bare", label: `${bare} product${bare > 1 ? "s" : ""} with no components`, severity: "high", to: "components" });
  return out;
}

/** The newest consent record is the current one. No record means no consent. */
export function currentConsent(artisanId: string, t: Pick<Tables, "consents">) {
  return t.consents.filter((c) => c.artisan_id === artisanId).sort((a, b) => b.recorded_at.localeCompare(a.recorded_at))[0];
}
