import type { Material } from "./types";

export type MatKind = "wood" | "panel" | "fabric" | "leather" | "metal" | "foam" | "finish" | "other";
export interface KindField { key: string; label: string; hint?: string; placeholder?: string; options?: string[] }
export interface KindDef { value: MatKind; label: string; intro?: string; fields: KindField[] }

const COC = ["None", "FSC 100%", "FSC Mix", "FSC Recycled", "PEFC", "Other scheme"];
const YES = ["Yes", "No", "Not known"];

export const KINDS: KindDef[] = [
  { value: "wood", label: "Wood", intro: "Solid timber is in scope of the EU Deforestation Regulation (EUDR).", fields: [
    { key: "species", label: "Species (Latin name)", placeholder: "Quercus robur" },
    { key: "harvestCountry", label: "Country of harvest", placeholder: "Portugal" },
    { key: "harvestRegion", label: "Region or geolocation of harvest", hint: "Plot coordinates or the region the supplier gives you.", placeholder: "Alentejo, 38.57 N, 7.91 W" },
    { key: "eudrRef", label: "EUDR due diligence reference", hint: "The reference number from the operator who placed the timber on the EU market.", placeholder: "Reference number" },
    { key: "coc", label: "Chain of custody", options: COC },
    { key: "reclaimed", label: "Reclaimed or recycled timber", options: YES },
  ] },
  { value: "panel", label: "Wood panel", intro: "Panels are wood based, so origin and formaldehyde class both matter.", fields: [
    { key: "panelType", label: "Panel type", options: ["MDF", "HDF", "Particleboard", "Plywood", "OSB", "Blockboard", "Veneered panel", "Other"] },
    { key: "formaldehyde", label: "Formaldehyde class", options: ["E1 (EN 16516)", "E0.5", "CARB Phase 2", "TSCA Title VI", "No added formaldehyde", "Not known"] },
    { key: "panelCert", label: "Supplier panel certificate or test report no.", placeholder: "Report number" },
    { key: "species", label: "Wood species (if known)", placeholder: "Pinus sylvestris" },
    { key: "harvestCountry", label: "Country of harvest" },
    { key: "eudrRef", label: "EUDR due diligence reference", placeholder: "Reference number" },
    { key: "coc", label: "Chain of custody", options: COC },
  ] },
  { value: "fabric", label: "Fabric", intro: "Fibre composition must be labelled under EU Textile Regulation 1007/2011.", fields: [
    { key: "fibres", label: "Fibre composition by weight", placeholder: "85% wool, 15% polyamide" },
    { key: "construction", label: "Construction", options: ["Woven", "Knitted", "Non woven", "Other"] },
    { key: "weight", label: "Weight (grams per square metre)", placeholder: "420" },
    { key: "flame", label: "Flame retardant", options: ["None", "Treated", "Inherently flame retardant", "Not known"] },
    { key: "dye", label: "Dye and finish", placeholder: "Piece dyed, no PFAS finish" },
    { key: "recycled", label: "Recycled content (%)", placeholder: "0" },
    { key: "mill", label: "Mill or supplier", placeholder: "Name and country" },
  ] },
  { value: "leather", label: "Leather", intro: "Leather articles are covered by REACH limits on chromium VI, azo dyes and dimethyl fumarate.", fields: [
    { key: "leatherType", label: "Leather type", options: ["Aniline", "Semi aniline", "Pigmented", "Nubuck or suede", "Bonded", "Other"] },
    { key: "tanning", label: "Tanning", options: ["Chrome", "Vegetable", "Chrome free (synthetic)", "Combination", "Not known"] },
    { key: "hideOrigin", label: "Hide origin (country of rearing and slaughter)", placeholder: "Italy" },
    { key: "finish", label: "Finish", placeholder: "Water based topcoat" },
    { key: "cr6", label: "Chromium VI test report no.", hint: "Test result should be below the REACH limit.", placeholder: "Report number" },
    { key: "reach", label: "Azo dyes and dimethyl fumarate free", options: YES },
  ] },
  { value: "metal", label: "Metal", fields: [
    { key: "alloy", label: "Metal or alloy", placeholder: "Steel S235, Brass CuZn39Pb3" },
    { key: "coating", label: "Coating or plating", placeholder: "Powder coat, chrome free" },
    { key: "recycled", label: "Recycled content (%)" },
  ] },
  { value: "foam", label: "Foam or padding", fields: [
    { key: "foamType", label: "Type", options: ["Polyurethane", "Latex", "Memory foam", "Natural fibre", "Polyester wadding", "Other"] },
    { key: "density", label: "Density (kg per cubic metre)", placeholder: "35" },
    { key: "flame", label: "Flame retardant", options: ["None", "Treated", "Not known"] },
  ] },
  { value: "finish", label: "Finish, glue or paint", fields: [
    { key: "finishType", label: "Type", options: ["Oil", "Lacquer", "Wax", "Paint", "Adhesive", "Other"] },
    { key: "base", label: "Base", options: ["Water based", "Solvent based", "Solvent free", "Not known"] },
    { key: "voc", label: "VOC content", placeholder: "Below 5%" },
  ] },
  { value: "other", label: "Other", fields: [] },
];

export const kindLabel = (m: Pick<Material, "kind" | "kindOther">) => m.kind === "other" ? (m.kindOther?.trim() || "Other") : kindDef(m.kind)?.label;
export const kindDef = (k?: string) => KINDS.find((x) => x.value === k);
export const factsFor = (m: Pick<Material, "kind" | "facts">) => {
  const def = kindDef(m.kind); if (!def) return [];
  return def.fields.map((f) => ({ label: f.label, value: (m.facts?.[f.key] ?? "").trim() })).filter((x) => x.value);
};
export const pruneFacts = (kind: MatKind, facts: Record<string, string> = {}) => {
  const keys = new Set(kindDef(kind)?.fields.map((f) => f.key)); return Object.fromEntries(Object.entries(facts).filter(([k]) => keys.has(k)));
};
