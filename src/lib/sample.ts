import type { Artisan, DB, Evidence, Factory, Material, Passport, ProductRecord } from "./types";
import { PLACEHOLDER_PHOTOS } from "./placeholders";
import { DECLARATION, addDays, buildSnapshot } from "./rules";

const W1 = "ws_oak", W2 = "ws_nord", W3 = "ws_lumen";
const ago = (d: number) => addDays(-d);
const day = (d: number) => addDays(d).slice(0, 10);

export function seed(): DB {
  const factories: Factory[] = [
    { id: "f1", wsId: W1, name: "Fabrica Alentejo", country: "Portugal", address: "Rua das Oficinas 14, Evora", contact: "ops@fabrica-alentejo.pt", role: "Assembly and finishing" },
    { id: "f2", wsId: W1, name: "Serraria do Norte", country: "Portugal", address: "Zona Industrial 3, Braga", contact: "hello@serraria.pt", role: "Timber milling" },
    { id: "f3", wsId: W2, name: "Nordhaus Verkstad", country: "Sweden", address: "Hantverksgatan 8, Malmo", contact: "verkstad@nordhaus.se", role: "Assembly" },
  ];
  const materials: Material[] = [
    { id: "m1", kind: "wood", facts: { species: "Quercus robur", harvestCountry: "Portugal", coc: "FSC 100%", reclaimed: "No" }, wsId: W1, name: "FSC oak, solid", composition: "100% solid oak", type: "material", origin: "Portugal", updatedAt: ago(9) },
    { id: "m2", kind: "other", facts: {}, wsId: W1, name: "Natural cork", composition: "100% natural cork granulate, bound with polyurethane", type: "material", origin: "Portugal", updatedAt: ago(20) },
    { id: "m3", kind: "fabric", facts: { fibres: "85% wool, 15% polyamide", construction: "Woven", flame: "None" }, wsId: W1, name: "Wool bouclé fabric", composition: "85% wool, 15% polyamide", type: "material", origin: "Italy", updatedAt: ago(14) },
    { id: "m4", kind: "finish", facts: { finishType: "Oil", base: "Water based", voc: "Below 5%" }, wsId: W1, name: "Water based oil finish", composition: "Water based oil, VOC below 5%", type: "material", origin: "Germany", updatedAt: ago(30) },
    { id: "m5", kind: "leg", facts: { legType: "Leg", coating: "Powder coat", supplier: "Metalurgica Sul", svhc: "No", userReplaceable: "Yes, with common tools", spare: "Yes", fixing: "Screwed" }, wsId: W1, name: "Steel leg frame", composition: "Powder coated steel, 30% recycled content", type: "component", origin: "Spain", updatedAt: ago(6) },
    { id: "m6", kind: "foam", facts: { foamType: "Polyurethane", density: "35" }, wsId: W1, name: "Seat cushion foam", composition: "Polyurethane foam, density 35 kg per cubic metre", type: "material", origin: "Portugal", updatedAt: ago(4) },
    { id: "m7", kind: "connector", facts: { connType: "Connector", supplier: "Fittings Italia", partNo: "BR-220", coating: "None", svhc: "Yes", svhcName: "Lead (in brass)", scip: "SCIP-demo-0001", platingBan: "No", userReplaceable: "Specialist only", spare: "No", fixing: "Screwed" }, wsId: W1, name: "Brass fitting set", composition: "Brass CuZn39Pb3", type: "component", origin: "Italy", updatedAt: ago(3) },
    { id: "m8", kind: "panel", facts: { panelType: "Veneered panel", formaldehyde: "E1 (EN 16516)" }, wsId: W2, name: "Ash veneer", composition: "0.6 mm ash veneer on birch plywood", type: "material", origin: "Sweden", updatedAt: ago(5) },
  ];
  const artisans: Artisan[] = [
    { id: "a1", wsId: W1, publicName: "Joao Ferreira", code: "ART-0001", role: "Master woodworker", factoryId: "f1", story: "Joao has shaped oak by hand for 31 years and signs every frame.", consent: "given", visibility: "all", photo: "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%20400%20400%27%3E%3Cdefs%3E%3ClinearGradient%20id%3D%27g%27%20x1%3D%270%27%20y1%3D%270%27%20x2%3D%271%27%20y2%3D%271%27%3E%3Cstop%20offset%3D%270%27%20stop-color%3D%27%230a5cff%27%2F%3E%3Cstop%20offset%3D%271%27%20stop-color%3D%27%2300c6ff%27%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%27400%27%20height%3D%27400%27%20fill%3D%27url%28%23g%29%27%2F%3E%3Ccircle%20cx%3D%27200%27%20cy%3D%27160%27%20r%3D%2770%27%20fill%3D%27rgba%28255%2C255%2C255%2C.85%29%27%2F%3E%3Cpath%20d%3D%27M70%20400c0-80%2060-130%20130-130s130%2050%20130%20130z%27%20fill%3D%27rgba%28255%2C255%2C255%2C.85%29%27%2F%3E%3Ctext%20x%3D%27200%27%20y%3D%27185%27%20font-family%3D%27sans-serif%27%20font-size%3D%2764%27%20font-weight%3D%27700%27%20fill%3D%27%230a5cff%27%20text-anchor%3D%27middle%27%3EJF%3C%2Ftext%3E%3C%2Fsvg%3E", video: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4" },
    { id: "a2", wsId: W1, publicName: "Marta Silva", code: "ART-0002", role: "Upholsterer", factoryId: "f1", story: "Marta stitches every cushion cover in our Evora workshop.", consent: "given", visibility: "photo", photo: "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%20400%20400%27%3E%3Cdefs%3E%3ClinearGradient%20id%3D%27g%27%20x1%3D%270%27%20y1%3D%270%27%20x2%3D%271%27%20y2%3D%271%27%3E%3Cstop%20offset%3D%270%27%20stop-color%3D%27%230a2a9a%27%2F%3E%3Cstop%20offset%3D%271%27%20stop-color%3D%27%230a5cff%27%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%27400%27%20height%3D%27400%27%20fill%3D%27url%28%23g%29%27%2F%3E%3Ccircle%20cx%3D%27200%27%20cy%3D%27160%27%20r%3D%2770%27%20fill%3D%27rgba%28255%2C255%2C255%2C.85%29%27%2F%3E%3Cpath%20d%3D%27M70%20400c0-80%2060-130%20130-130s130%2050%20130%20130z%27%20fill%3D%27rgba%28255%2C255%2C255%2C.85%29%27%2F%3E%3Ctext%20x%3D%27200%27%20y%3D%27185%27%20font-family%3D%27sans-serif%27%20font-size%3D%2764%27%20font-weight%3D%27700%27%20fill%3D%27%230a2a9a%27%20text-anchor%3D%27middle%27%3EMS%3C%2Ftext%3E%3C%2Fsvg%3E" },
    { id: "a3", wsId: W1, publicName: "Rui Costa", code: "ART-0003", role: "Finisher", factoryId: "f1", story: "", consent: "withdrawn", visibility: "name" },
    { id: "a4", wsId: W1, publicName: "Ines Duarte", code: "ART-0004", role: "Cork specialist", factoryId: "f2", story: "Ines selects each cork panel by grain.", consent: "none", visibility: "name", idCard: true },
  ];
  const evidence: Evidence[] = [
    { id: "e1", materialIds: ["m1"], wsId: W1, name: "FSC chain of custody", type: "Certificate", assurance: "independent", issuer: "FSC International", reportNo: "FSC-C123456", validUntil: day(220), updatedAt: ago(12) },
    { id: "e2", materialIds: ["m2"], wsId: W1, name: "Cork origin letter", type: "Supplier letter", assurance: "supplier", issuer: "Corticeira Sul", reportNo: "", validUntil: day(18), updatedAt: ago(40) },
    { id: "e3", materialIds: ["m3"], wsId: W1, name: "Wool traceability report", type: "Report", assurance: "reviewed", issuer: "Tessuti Vegni", reportNo: "TV-2026-88", validUntil: day(300), reviewedBy: "Sofia Almeida", reviewedRole: "Owner", reviewedAt: ago(8), updatedAt: ago(8) },
    { id: "e4", materialIds: ["m4"], wsId: W1, name: "Finish emissions test", type: "Test report", assurance: "independent", issuer: "Eurofins", reportNo: "EF-77120", validUntil: day(-12), updatedAt: ago(60) },
    { id: "e6", factoryIds: ["f1"], wsId: W1, name: "ISO 9001 quality management", type: "Management system certificate", assurance: "independent", issuer: "Bureau Veritas", reportNo: "BV-9001-55120", validUntil: day(200), updatedAt: ago(30) },
    { id: "e5", materialIds: ["m5"], wsId: W1, name: "Recycled steel declaration", type: "Supplier letter", assurance: "supplier", issuer: "Aceros Norte", reportNo: "", validUntil: day(400), updatedAt: ago(2) },
  ];
  const base = { weight: "", repair: "", disassembly: "", quantity: "", batchCode: "", artisanIds: [] as string[], notes: "", image: undefined };
  const records: ProductRecord[] = ([
    { ...base, id: "r1", wsId: W1, kind: "product", name: "Alba dining chair", category: "Dining chair", code: "FRN-ALBA-001", productionDate: day(-70), dimensions: "46 x 52 x 84 cm", weight: "5.2 kg", factoryId: "f1", materialIds: ["m1", "m3", "m5"], substances: "none", substancesNote: "", care: "Wipe with a damp cloth. Re-oil once a year.", recycling: "Separate the steel frame and fabric. Oak is recyclable as clean wood.", repair: "Replacement legs available for ten years.", disassembly: "Six hex screws. No glue between parts.", artisanIds: ["a1", "a2", "a3"], updatedAt: ago(1) },
    { ...base, id: "r2", wsId: W1, kind: "product", name: "Cedro oak table", category: "Table", code: "FRN-CEDRO-001", productionDate: day(-120), dimensions: "180 x 90 x 75 cm", weight: "38 kg", factoryId: "f1", materialIds: ["m1", "m4"], substances: "none", substancesNote: "", care: "Clean with mild soap. Oil twice a year.", recycling: "Clean solid wood. Take to a wood recycling point.", artisanIds: ["a1"], updatedAt: ago(30) },
    { ...base, id: "r3", wsId: W1, kind: "batch", name: "Brisa lounge armchair", category: "Armchair", code: "FRN-BRISA-001", productionDate: day(-20), dimensions: "78 x 80 x 82 cm", weight: "14 kg", factoryId: "f1", materialIds: ["m3", "m6", "m5"], substances: "none", substancesNote: "", care: "Vacuum weekly. Spot clean only.", recycling: "Foam and fabric go to textile recycling.", quantity: "120", batchCode: "B-2026-014", artisanIds: ["a2"], updatedAt: ago(3) },
    { ...base, id: "r4", wsId: W1, kind: "product", name: "Luz floor lamp", category: "Lighting", code: "FRN-LUZ-001", productionDate: "", dimensions: "", factoryId: "f1", materialIds: ["m7"], substances: "", substancesNote: "", care: "", recycling: "", updatedAt: ago(2) },
    { ...base, id: "r5", wsId: W1, kind: "product", name: "Sol cork stool", category: "Stool", code: "FRN-SOL-001", productionDate: day(-10), dimensions: "40 x 40 x 45 cm", weight: "3 kg", factoryId: "f2", materialIds: ["m2"], substances: "none", substancesNote: "", care: "Wipe with a dry cloth.", recycling: "Natural cork, compost or recycle.", artisanIds: ["a4"], updatedAt: ago(1) },
    { ...base, id: "r6", wsId: W1, kind: "product", name: "Vento shelf", category: "Storage", code: "FRN-VENTO-001", productionDate: day(-200), dimensions: "120 x 30 x 180 cm", weight: "24 kg", factoryId: "f1", materialIds: ["m1", "m5"], substances: "none", substancesNote: "", care: "Dust regularly.", recycling: "Separate steel and oak.", updatedAt: ago(90) },
    { ...base, id: "r7", wsId: W2, kind: "product", name: "Fjord bench", category: "Table", code: "FRN-FJORD-001", productionDate: day(-30), dimensions: "140 x 40 x 45 cm", factoryId: "f3", materialIds: ["m8"], substances: "none", substancesNote: "", care: "Wipe clean.", recycling: "Clean wood.", updatedAt: ago(10) },
  ] as ProductRecord[]).map((r) => (PLACEHOLDER_PHOTOS[r.id] ? { ...r, image: PLACEHOLDER_PHOTOS[r.id] } : r));
  const db: DB = {
    users: [
      { id: "u0", name: "Shahmir Khan", email: "shahmir@aehsas.io", role: "owner", wsId: null, platformAdmin: true, lastSignIn: ago(0) },
      { id: "u1", name: "Sofia Almeida", email: "sofia@oakandember.pt", role: "owner", wsId: W1, lastSignIn: ago(0) },
      { id: "u2", name: "Marco Pinto", email: "marco@oakandember.pt", role: "admin", wsId: W1, lastSignIn: ago(2) },
      { id: "u3", name: "Lena Moreira", email: "lena@oakandember.pt", role: "editor", wsId: W1, lastSignIn: ago(1) },
      { id: "u4", name: "Tomas Reis", email: "tomas@oakandember.pt", role: "viewer", wsId: W1, lastSignIn: ago(6) },
      { id: "u8", name: "Saran", email: "saran", role: "owner", wsId: W1, lastSignIn: ago(0) },
      { id: "u7", name: "Dummy Checker", email: "check@aehsas.io", role: "owner", wsId: W1, lastSignIn: ago(0) },
      { id: "u5", name: "Anna Lindqvist", email: "anna@nordhaus.se", role: "owner", wsId: W2, lastSignIn: ago(3) },
      { id: "u6", name: "Pablo Ortega", email: "pablo@casalumen.es", role: "owner", wsId: W3, lastSignIn: ago(40) },
    ],
    workspaces: [
      { id: W1, name: "Oak and Ember Furniture", country: "Portugal", address: "Rua das Oficinas 14, Evora, Portugal", state: "trial", trialEnds: addDays(24), createdAt: ago(6), lastActive: ago(0) },
      { id: W2, name: "Nordhaus Living", country: "Sweden", address: "Hantverksgatan 8, Malmo, Sweden", state: "active", trialEnds: ago(20), createdAt: ago(80), lastActive: ago(3) },
      { id: W3, name: "Casa Lumen", country: "Spain", address: "Calle Mayor 22, Valencia, Spain", state: "lapsed", trialEnds: ago(55), createdAt: ago(130), lastActive: ago(40) },
    ],
    factories, artisans, materials, evidence,
    claims: [
      { id: "c1", wsId: W1, statement: "Made from FSC certified oak", productIds: ["r1", "r2", "r6"], materialIds: ["m1"], evidenceIds: ["e1"], updatedAt: ago(12) },
      { id: "c2", wsId: W1, statement: "Cork sourced from Portuguese montado", productIds: ["r5"], evidenceIds: ["e2"], updatedAt: ago(40) },
      { id: "c3", wsId: W1, statement: "Low emission water based finish", productIds: ["r2"], evidenceIds: ["e4"], updatedAt: ago(60) },
      { id: "c4", wsId: W1, statement: "Hand finished in Evora", productIds: ["r1", "r3"], evidenceIds: [], updatedAt: ago(5) },
    ],
    records, passports: [], packs: [], audit: [],
    settings: { trialDays: 30, declaration: DECLARATION },
  };
  const mk = (id: string, recordId: string, vs: { daysAgo: number; mutate?: (r: ProductRecord) => void }[], extra: Partial<Passport> = {}) => {
    const r = db.records.find((x) => x.id === recordId)!;
    const versions = vs.map((v, i) => {
      const copy = { ...r, materialIds: [...r.materialIds] };
      v.mutate?.(copy);
      return { n: i + 1, publishedAt: ago(v.daysAgo), signerName: "Sofia Almeida", signerRole: "Owner", declaration: DECLARATION, snapshot: buildSnapshot(db, copy) };
    });
    db.passports.push({ id, wsId: r.wsId, recordId, status: "published", versions, views: 0, ...extra });
  };
  mk("AHS-FRN-2026-00123", "r1", [{ daysAgo: 40, mutate: (r) => { r.care = "Wipe with a damp cloth."; } }, { daysAgo: 12 }], { views: 248 });
  db.records.find((r) => r.id === "r1")!.care = "Wipe with a damp cloth. Re-oil once a year. Avoid direct sunlight.";
  mk("AHS-FRN-2026-00124", "r2", [{ daysAgo: 60 }], { views: 91 });
  mk("AHS-FRN-2026-00125", "r6", [{ daysAgo: 85 }], { status: "revoked", revokedAt: ago(10), revokeReason: "Design withdrawn from sale", views: 34 });
  mk("AHS-FRN-2026-00126", "r7", [{ daysAgo: 8 }], { views: 12 });
  db.audit = [
    { id: "x1", wsId: W1, actor: "Sofia Almeida", action: "Published passport", detail: "Alba dining chair, version 2", at: ago(12) },
    { id: "x2", wsId: W1, actor: "Lena Moreira", action: "Edited product", detail: "Alba dining chair", at: ago(1) },
    { id: "x3", wsId: W1, actor: "Marco Pinto", action: "Uploaded evidence", detail: "Recycled steel declaration", at: ago(2) },
  ];
  return db;
}
