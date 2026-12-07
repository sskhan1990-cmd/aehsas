// Illustrative content for screens that are not connected to the database yet.
export const completenessTrend = [
  { month: "Jan", value: 58 }, { month: "Feb", value: 63 }, { month: "Mar", value: 67 },
  { month: "Apr", value: 74 }, { month: "May", value: 79 }, { month: "Jun", value: 82 },
];

export const artisans = [
  { id: "ART-01", name: "Mara Jensen", role: "Master upholsterer", facility: "Atelier Greenwood, Bristol", consent: "granted", products: 4 },
  { id: "ART-02", name: "Tomas Vela", role: "Cabinetmaker", facility: "Atelier Greenwood, Bristol", consent: "granted", products: 6 },
  { id: "ART-03", name: "Ingrid Sól", role: "Finisher", facility: "Halden Finishing", consent: "pending", products: 3 },
  { id: "ART-04", name: "Daniel Owusu", role: "Frame assembler", facility: "Baltic Frames", consent: "declined", products: 2 },
];

export const processes = [
  { id: "PRC-01", name: "Kiln drying", type: "Material prep", facility: "Nordwood Timber", usedIn: 5 },
  { id: "PRC-02", name: "CNC cutting", type: "Fabrication", facility: "Atelier Greenwood, Bristol", usedIn: 6 },
  { id: "PRC-03", name: "Hand upholstery", type: "Assembly", facility: "Atelier Greenwood, Bristol", usedIn: 3 },
  { id: "PRC-04", name: "Low-VOC oil finish", type: "Finishing", facility: "Halden Finishing", usedIn: 4 },
  { id: "PRC-05", name: "QA inspection", type: "Quality", facility: "Atelier Greenwood, Bristol", usedIn: 6 },
];

export const integrations = [
  { id: "i1", name: "ERP System", desc: "Sync products, batches & BOM" },
  { id: "i2", name: "PLM System", desc: "Product lifecycle records" },
  { id: "i3", name: "PIM System", desc: "Product information management" },
  { id: "i4", name: "Public API", desc: "Programmatic access to the graph" },
  { id: "i5", name: "Carbon Ledger", desc: "Lifecycle emissions data" },
  { id: "i6", name: "Customs / EORI", desc: "Provenance & import records" },
];

export const team = [
  { id: "u1", name: "Jane Doe", email: "jane@example.com", role: "Owner", status: "active" },
  { id: "u2", name: "Tomas Vela", email: "tomas@example.com", role: "Admin", status: "active" },
  { id: "u3", name: "Sam Hale", email: "sam@example.com", role: "Viewer", status: "pending" },
];
