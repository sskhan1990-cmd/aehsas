import { supabase } from "./supabase";

const iso = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
const img = (id: string) => `https://images.unsplash.com/${id}?w=900&h=700&fit=crop&auto=format`;

async function ins<T extends { id: string; name?: string }>(table: string, rows: Record<string, unknown>[]): Promise<T[]> {
  const { data, error } = await supabase.from(table).insert(rows).select();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T[];
}

/** Loads a small furniture example into the organisation, for demos. Everything is ordinary editable data. */
export async function loadSampleData(orgId: string) {
  const o = { org_id: orgId };

  const sup = await ins<{ id: string; name: string }>("suppliers", [
    { ...o, name: "Nordwood Timber", country: "Poland", type: "Raw material", tier: "Tier 1", status: "verified" },
    { ...o, name: "Kvadrat Mills", country: "Denmark", type: "Textile", tier: "Tier 1", status: "verified" },
    { ...o, name: "EcoFoam GmbH", country: "Germany", type: "Foam", tier: "Tier 2", status: "pending" },
    { ...o, name: "Baltic Frames", country: "Lithuania", type: "Components", tier: "Tier 1", status: "verified" },
    { ...o, name: "Halden Finishing", country: "Sweden", type: "Facility", tier: "Tier 1", status: "review" },
  ]);
  const S = (n: string) => sup.find((x) => x.name === n)!.id;

  const mat = await ins<{ id: string; name: string }>("materials", [
    { ...o, name: "FSC European Oak", type: "Timber", standard: "FSC-C012345", origin: "Poland", status: "verified" },
    { ...o, name: "Solid Ash", type: "Timber", standard: "PEFC", origin: "Lithuania", status: "verified" },
    { ...o, name: "Wool-blend textile", type: "Textile", standard: "OEKO-TEX 100", origin: "Denmark", status: "verified" },
    { ...o, name: "Recycled PU foam", type: "Foam", standard: "GRS", origin: "Germany", status: "pending" },
    { ...o, name: "Hardwood frame", type: "Timber", standard: "PEFC", origin: "Lithuania", status: "verified" },
  ]);
  const M = (n: string) => mat.find((x) => x.name === n)!.id;

  const prod = await ins<{ id: string; name: string }>("products", [
    { ...o, code: "PRD-0012", name: "Aalto Lounge Chair", category: "Seating", status: "published", description: "FSC oak frame lounge chair with wool-blend upholstery.", image_path: img("photo-1567538096630-e0c55bd6374c") },
    { ...o, code: "PRD-0011", name: "Linnea Dining Table", category: "Tables", status: "active", description: "Solid ash extending dining table, oil finish.", image_path: img("photo-1577140917170-285929fb55b7") },
    { ...o, code: "PRD-0009", name: "Corso Three-Seat Sofa", category: "Seating", status: "review", description: "Modular sofa, recycled-fibre cushions, hardwood base.", image_path: img("photo-1493663284031-b7e3aefcae8e") },
    { ...o, code: "PRD-0006", name: "Tove Floor Lamp", category: "Lighting", status: "draft", description: "Linen shade floor lamp with brass stem.", image_path: img("photo-1507473885765-e6ed057f782c") },
  ]);
  const P = (n: string) => prod.find((x) => x.name === n)!.id;

  await ins("components", [
    { ...o, product_id: P("Aalto Lounge Chair"), name: "Seat frame", material_id: M("FSC European Oak"), supplier_id: S("Nordwood Timber"), quantity: 1, unit: "unit" },
    { ...o, product_id: P("Aalto Lounge Chair"), name: "Upholstery panel", material_id: M("Wool-blend textile"), supplier_id: S("Kvadrat Mills"), quantity: 1.4, unit: "m²" },
    { ...o, product_id: P("Aalto Lounge Chair"), name: "Foam cushion", material_id: M("Recycled PU foam"), supplier_id: S("EcoFoam GmbH"), quantity: 2, unit: "units" },
    { ...o, product_id: P("Linnea Dining Table"), name: "Table top", material_id: M("Solid Ash"), supplier_id: S("Nordwood Timber"), quantity: 1, unit: "unit" },
    { ...o, product_id: P("Linnea Dining Table"), name: "Leg assembly", material_id: M("Solid Ash"), supplier_id: S("Nordwood Timber"), quantity: 4, unit: "units" },
    { ...o, product_id: P("Corso Three-Seat Sofa"), name: "Sofa base", material_id: M("Hardwood frame"), supplier_id: S("Baltic Frames"), quantity: 1, unit: "unit" },
  ]);

  const f = (n: string) => `${orgId}/sample/${n}`;
  const ev = await ins<{ id: string; file_name: string }>("evidence", [
    { ...o, file_name: "FSC-COC-Nordwood-2026.pdf", file_path: f("FSC-COC-Nordwood-2026.pdf"), type: "Chain of Custody", supplier_id: S("Nordwood Timber"), expires_on: iso(330), status: "verified" },
    { ...o, file_name: "OEKO-TEX-Kvadrat.pdf", file_path: f("OEKO-TEX-Kvadrat.pdf"), type: "Certificate", supplier_id: S("Kvadrat Mills"), expires_on: iso(250), status: "verified" },
    { ...o, file_name: "GRS-EcoFoam-recycled.pdf", file_path: f("GRS-EcoFoam-recycled.pdf"), type: "Certificate", supplier_id: S("EcoFoam GmbH"), expires_on: iso(20), status: "review" },
    { ...o, file_name: "Emission-test-report.pdf", file_path: f("Emission-test-report.pdf"), type: "Test Report", supplier_id: S("Halden Finishing"), expires_on: iso(700), status: "verified" },
  ]);
  const E = (n: string) => ev.find((x) => x.file_name.startsWith(n))!.id;

  const cl = await ins<{ id: string; statement: string }>("claims", [
    { ...o, product_id: P("Aalto Lounge Chair"), statement: "Frame timber is FSC-certified from responsibly managed forests", type: "Provenance", status: "verified" },
    { ...o, product_id: P("Aalto Lounge Chair"), statement: "Upholstery is free of harmful substances (OEKO-TEX 100)", type: "Compliance", status: "verified" },
    { ...o, product_id: P("Linnea Dining Table"), statement: "Low-VOC finish (emission tested)", type: "Compliance", status: "verified" },
    { ...o, product_id: P("Corso Three-Seat Sofa"), statement: "Cushion foam contains at least 60% recycled content", type: "Environmental", status: "review" },
    { ...o, product_id: null, statement: "Manufactured in a carbon-neutral certified facility", type: "Environmental", status: "draft" },
  ]);
  const C = (s: string) => cl.find((x) => x.statement.startsWith(s))!.id;

  await ins("claim_evidence", [
    { org_id: orgId, claim_id: C("Frame timber"), evidence_id: E("FSC-COC") },
    { org_id: orgId, claim_id: C("Upholstery"), evidence_id: E("OEKO-TEX") },
    { org_id: orgId, claim_id: C("Low-VOC"), evidence_id: E("Emission") },
    { org_id: orgId, claim_id: C("Cushion foam"), evidence_id: E("GRS") },
  ]);

  await ins("batches", [
    { ...o, product_id: P("Aalto Lounge Chair"), batch_code: "AHS-FRN-2026-00123", quantity: 120, manufactured_on: "2026-05-12", visibility: "public" },
    { ...o, product_id: P("Linnea Dining Table"), batch_code: "AHS-FRN-2026-00121", quantity: 40, manufactured_on: "2026-05-06", visibility: "private" },
    { ...o, product_id: P("Corso Three-Seat Sofa"), batch_code: "AHS-FRN-2026-00115", quantity: 22, manufactured_on: "2026-04-20", visibility: "private" },
  ]);
}
