import type { Material } from "./types";

export type ItemType = "material" | "component";
export interface KindField { country?: boolean; key: string; label: string; hint?: string; placeholder?: string; options?: string[]; group: string; showIf?: { key: string; value: string } }
export interface KindDef { value: string; label: string; for: ItemType; intro?: string; skin?: boolean; fields: Omit<KindField, "group">[] }

const COC = ["None", "FSC 100%", "FSC Mix", "FSC Recycled", "PEFC", "Other scheme"];
const YES = ["Yes", "No", "Not known"];
const D = "Details";

/** MATERIALS: bulk things a product is made from. */
export const MATERIAL_KINDS: KindDef[] = [
  { value: "wood", label: "Wood", for: "material", intro: "Solid timber is in scope of the EU Deforestation Regulation (EUDR).", fields: [
    { key: "species", label: "Species (Latin name)", placeholder: "Quercus robur" },
    { key: "harvestCountry", label: "Country of harvest", country: true },
    { key: "harvestRegion", label: "Region or geolocation of harvest", hint: "Plot coordinates or the region the supplier gives you.", placeholder: "Alentejo, 38.57 N, 7.91 W" },
    { key: "eudrRef", label: "EUDR due diligence reference", hint: "The reference number from the operator who placed the timber on the EU market.", placeholder: "Reference number" },
    { key: "coc", label: "Chain of custody", options: COC },
    { key: "reclaimed", label: "Reclaimed or recycled timber", options: YES },
  ] },
  { value: "panel", label: "Wood panel", for: "material", intro: "Panels are wood based, so origin and formaldehyde class both matter.", fields: [
    { key: "panelType", label: "Panel type", options: ["MDF", "HDF", "Particleboard", "Plywood", "OSB", "Blockboard", "Veneered panel", "Other"] },
    { key: "formaldehyde", label: "Formaldehyde class", options: ["E1 (EN 16516)", "E0.5", "CARB Phase 2", "TSCA Title VI", "No added formaldehyde", "Not known"] },
    { key: "panelCert", label: "Supplier panel certificate or test report no.", placeholder: "Report number" },
    { key: "species", label: "Wood species (if known)", placeholder: "Pinus sylvestris" },
    { key: "harvestCountry", label: "Country of harvest", country: true },
    { key: "eudrRef", label: "EUDR due diligence reference", placeholder: "Reference number" },
    { key: "coc", label: "Chain of custody", options: COC },
  ] },
  { value: "fabric", label: "Fabric", for: "material", intro: "Fibre composition must be labelled under EU Textile Regulation 1007/2011.", fields: [
    { key: "fibres", label: "Fibre composition by weight", placeholder: "85% wool, 15% polyamide" },
    { key: "construction", label: "Construction", options: ["Woven", "Knitted", "Non woven", "Other"] },
    { key: "weight", label: "Weight (grams per square metre)", placeholder: "420" },
    { key: "flame", label: "Flame retardant", options: ["None", "Treated", "Inherently flame retardant", "Not known"] },
    { key: "dye", label: "Dye and finish", placeholder: "Piece dyed, no PFAS finish" },
    { key: "recycled", label: "Recycled content (%)", placeholder: "0" },
    { key: "mill", label: "Mill or supplier", placeholder: "Name and country" },
  ] },
  { value: "leather", label: "Leather", for: "material", intro: "Leather articles are covered by REACH limits on chromium VI, azo dyes and dimethyl fumarate.", fields: [
    { key: "leatherType", label: "Leather type", options: ["Aniline", "Semi aniline", "Pigmented", "Nubuck or suede", "Bonded", "Other"] },
    { key: "tanning", label: "Tanning", options: ["Chrome", "Vegetable", "Chrome free (synthetic)", "Combination", "Not known"] },
    { key: "hideOrigin", label: "Hide origin (country of rearing and slaughter)", country: true },
    { key: "finish", label: "Finish", placeholder: "Water based topcoat" },
    { key: "cr6", label: "Chromium VI test report no.", hint: "Test result should be below the REACH limit.", placeholder: "Report number" },
    { key: "reach", label: "Azo dyes and dimethyl fumarate free", options: YES },
  ] },
  { value: "foam", label: "Foam or padding", for: "material", fields: [
    { key: "foamType", label: "Type", options: ["Polyurethane", "Latex", "Memory foam", "Natural fibre", "Polyester wadding", "Other"] },
    { key: "density", label: "Density (kg per cubic metre)", placeholder: "35" },
    { key: "flame", label: "Flame retardant", options: ["None", "Treated", "Not known"] },
  ] },
  { value: "metal", label: "Metal (sheet, tube or bar)", for: "material", fields: [
    { key: "alloy", label: "Metal or alloy", placeholder: "Steel S235, aluminium 6063" },
    { key: "coating", label: "Coating or plating", placeholder: "Powder coat" },
    { key: "recycled", label: "Recycled content (%)" },
  ] },
  { value: "plastic", label: "Plastic", for: "material", fields: [
    { key: "polymer", label: "Polymer", placeholder: "PP, ABS, PA6" },
    { key: "recycled", label: "Recycled content (%)" },
    { key: "marking", label: "Polymer marking on the part", options: YES },
  ] },
  { value: "glass", label: "Glass or stone", for: "material", fields: [
    { key: "kind", label: "Type", placeholder: "Tempered glass, marble, ceramic" },
    { key: "thickness", label: "Thickness (mm)" },
  ] },
  { value: "finish", label: "Finish, glue or paint", for: "material", fields: [
    { key: "finishType", label: "Type", options: ["Oil", "Lacquer", "Wax", "Paint", "Adhesive", "Other"] },
    { key: "base", label: "Base", options: ["Water based", "Solvent based", "Solvent free", "Not known"] },
    { key: "voc", label: "VOC content", placeholder: "Below 5%" },
  ] },
  { value: "other", label: "Other", for: "material", fields: [] },
];

/** COMPONENTS: bought in, countable parts. Each one is an article under REACH, so substance duties apply per component. */
const hw = (value: string, label: string, fields: KindDef["fields"], skin = false): KindDef => ({ value, label, for: "component", skin, fields });
export const COMPONENT_KINDS: KindDef[] = [
  hw("fastener", "Screws, bolts, nuts and dowels", [
    { key: "fastenerType", label: "Type", options: ["Screw", "Bolt", "Nut", "Washer", "Dowel", "Cam lock", "Rivet", "Nail", "Staple", "Other"] },
    { key: "size", label: "Size", placeholder: "M6 x 40 mm" },
  ]),
  hw("hinge", "Hinges", [
    { key: "hingeType", label: "Type", options: ["Concealed", "Butt", "Piano", "Pivot", "Other"] },
    { key: "softClose", label: "Soft close", options: YES },
  ]),
  hw("slide", "Drawer slides and runners", [
    { key: "slideType", label: "Type", options: ["Ball bearing", "Roller", "Under mount", "Wooden", "Other"] },
    { key: "loadKg", label: "Rated load (kg)", placeholder: "30" },
    { key: "softClose", label: "Soft close", options: YES },
  ]),
  hw("handle", "Handles, knobs and pulls", [
    { key: "handleType", label: "Type", options: ["Handle", "Knob", "Pull", "Recessed", "Other"] },
  ], true),
  hw("leg", "Legs, feet and glides", [
    { key: "legType", label: "Type", options: ["Leg", "Foot", "Adjustable foot", "Glide", "Other"] },
    { key: "loadKg", label: "Rated load (kg)" },
  ]),
  hw("castor", "Castors and wheels", [
    { key: "tread", label: "Tread material", options: ["Rubber", "Polyurethane", "Nylon", "Other"] },
    { key: "loadKg", label: "Rated load (kg)" },
    { key: "brake", label: "Brake", options: YES },
  ]),
  hw("gaslift", "Gas lifts and springs", [
    { key: "stroke", label: "Stroke (mm)" },
    { key: "force", label: "Force (N)" },
  ]),
  hw("connector", "Brackets and connectors", [
    { key: "connType", label: "Type", options: ["Bracket", "Corner brace", "Shelf support", "Connector", "Other"] },
  ]),
  hw("lock", "Locks and catches", [
    { key: "lockType", label: "Type", options: ["Cam lock", "Latch", "Magnet catch", "Key lock", "Other"] },
  ], true),
  hw("mechanism", "Mechanisms (swivel, recliner, height adjust)", [
    { key: "mechType", label: "Type", options: ["Swivel", "Recliner", "Height adjust", "Tilt", "Folding", "Other"] },
    { key: "loadKg", label: "Rated load (kg)" },
  ]),
  hw("electrical", "Electrical (LED, driver, motor, cable)", [
    { key: "voltage", label: "Voltage", placeholder: "12 V DC" },
    { key: "doc", label: "EU declaration of conformity ref.", placeholder: "Reference" },
    { key: "rohs", label: "RoHS compliant", options: YES },
  ], true),
  hw("other", "Other", [], true),
];

const spec = (def: KindDef): KindField[] => {
  const own = def.fields.map((f) => ({ ...f, group: D }));
  if (def.for === "material") return own;
  const identity: KindField[] = [
    { key: "supplier", label: "Supplier or manufacturer", placeholder: "Blum, Hettich, Hafele", group: "Identification" },
    { key: "partNo", label: "Part number or model", placeholder: "71B3550", group: "Identification" },
  ];
  const build: KindField[] = [
    { key: "coating", label: "Coating or plating", placeholder: "Zinc plated, nickel, powder coat, none", group: D },
    { key: "weightG", label: "Weight per piece (grams)", group: D },
  ];
  const comp: KindField[] = [
    { key: "svhc", label: "Candidate List SVHC above 0.1% in this part", hint: "Counted per component, not per finished product. Leaded brass can exceed it.", options: ["No", "Yes", "Not known"], group: "Compliance" },
    { key: "svhcName", label: "Which substance", showIf: { key: "svhc", value: "Yes" }, placeholder: "Lead", group: "Compliance" },
    { key: "scip", label: "SCIP notification number", showIf: { key: "svhc", value: "Yes" }, placeholder: "SCIP number", group: "Compliance" },
    ...(def.skin ? [{ key: "nickel", label: "Nickel release test report no. (EN 1811)", hint: "For parts that touch skin. Limit is 0.5 micrograms per square cm per week.", placeholder: "Report number", group: "Compliance" }] : []),
    { key: "platingBan", label: "Cadmium or hexavalent chromium used in plating", hint: "Cadmium plating is restricted under REACH Annex XVII.", options: ["No", "Yes", "Not known"], group: "Compliance" },
  ];
  const repair: KindField[] = [
    { key: "userReplaceable", label: "Can the user replace it", options: ["Yes, by hand", "Yes, with common tools", "Specialist only", "No"], group: "Repair and reuse" },
    { key: "spare", label: "Spare part available", options: ["Yes", "No"], group: "Repair and reuse" },
    { key: "fixing", label: "How it is fixed", options: ["Screwed", "Clipped", "Glued", "Welded", "Riveted", "Other"], group: "Repair and reuse" },
  ];
  return [...identity, ...own, ...build, ...comp, ...repair];
};

export const kindsFor = (t: ItemType) => (t === "component" ? COMPONENT_KINDS : MATERIAL_KINDS);
export const kindDef = (k?: string, t?: ItemType) => [...MATERIAL_KINDS, ...COMPONENT_KINDS].find((x) => x.value === k && (!t || x.for === t));
export const fieldsOf = (m: Pick<Material, "kind" | "type">): KindField[] => { const d = kindDef(m.kind, m.type); return d ? spec(d) : []; };
export const CUSTOM = "custom:";
export const kindLabel = (m: Pick<Material, "kind" | "kindOther" | "type">) => m.kind?.startsWith(CUSTOM) ? m.kind.slice(CUSTOM.length) : m.kind === "other" ? (m.kindOther?.trim() || "Other") : kindDef(m.kind, m.type)?.label;
const visible = (f: KindField, facts: Record<string, string> = {}) => !f.showIf || facts[f.showIf.key] === f.showIf.value;
export const visibleFields = (m: Pick<Material, "kind" | "type" | "facts">) => fieldsOf(m).filter((f) => visible(f, m.facts));
export const factsFor = (m: Pick<Material, "kind" | "type" | "facts">) => visibleFields(m).map((f) => ({ label: f.label, value: (m.facts?.[f.key] ?? "").trim() })).filter((x) => x.value);
export const pruneFacts = (m: Pick<Material, "kind" | "type">, facts: Record<string, string> = {}) => {
  const keys = new Set(fieldsOf(m).map((f) => f.key)); return Object.fromEntries(Object.entries(facts).filter(([k]) => keys.has(k)));
};

/** Classes offered in a picker: built in ones the company has not hidden, then its own. The current value is always kept so old items still read correctly. */
export function kindOptions(ws: { customKinds?: { material: string[]; component: string[] }; hiddenKinds?: string[] } | undefined, t: ItemType, current?: string) {
  const hidden = new Set(ws?.hiddenKinds ?? []);
  const base = kindsFor(t).filter((k) => k.value !== "other" && (!hidden.has(`${t}:${k.value}`) || k.value === current)).map((k) => ({ value: k.value, label: k.label, custom: false }));
  const own = (ws?.customKinds?.[t] ?? []).map((n) => ({ value: CUSTOM + n, label: n, custom: true }));
  const out = [...base, ...own];
  if (current && !out.some((o) => o.value === current)) out.push({ value: current, label: current.startsWith(CUSTOM) ? current.slice(CUSTOM.length) : kindDef(current, t)?.label ?? current, custom: current.startsWith(CUSTOM) });
  return out;
}
