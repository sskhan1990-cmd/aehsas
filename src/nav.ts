import { LayoutDashboard, Package, Boxes, Component, Layers, Factory, FileCheck2, BadgeCheck, Users, Workflow, QrCode, PackageCheck, BarChart3, Plug, Settings, LucideIcon } from "lucide-react";

export type ViewKey =
  | "dashboard" | "products" | "batches" | "components" | "materials" | "suppliers"
  | "evidence" | "claims" | "artisans" | "processes" | "passports" | "compliance" | "reports" | "integrations" | "settings";

export interface NavItem { key: ViewKey; label: string; icon: LucideIcon; sample?: boolean }
export interface NavGroup { label: string; items: NavItem[] }

export const navGroups: NavGroup[] = [
  { label: "Overview", items: [{ key: "dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  {
    label: "Product data",
    items: [
      { key: "products", label: "Products", icon: Package },
      { key: "batches", label: "Batches", icon: Boxes },
      { key: "components", label: "Components", icon: Component },
      { key: "materials", label: "Materials", icon: Layers },
      { key: "suppliers", label: "Suppliers & Facilities", icon: Factory },
    ],
  },
  {
    label: "Trust & evidence",
    items: [
      { key: "evidence", label: "Evidence", icon: FileCheck2 },
      { key: "claims", label: "Claims", icon: BadgeCheck },
      { key: "artisans", label: "Artisans / Makers", icon: Users },
      { key: "processes", label: "Processes", icon: Workflow, sample: true },
    ],
  },
  {
    label: "Publish & operate",
    items: [
      { key: "passports", label: "Passports", icon: QrCode },
      { key: "compliance", label: "Compliance Pack", icon: PackageCheck },
      { key: "reports", label: "Reports", icon: BarChart3 },
      { key: "integrations", label: "Integrations", icon: Plug, sample: true },
      { key: "settings", label: "Settings", icon: Settings },
    ],
  },
];

export const viewMeta: Record<ViewKey, { index: string; title: string; subtitle: string }> = {
  dashboard: { index: "5.1 · Operate", title: "Dashboard", subtitle: "The health of your product-data graph at a glance." },
  products: { index: "2.1 · Product data", title: "Products", subtitle: "Every product modelled as a node in the trust graph." },
  batches: { index: "4.1 · Passport & publish", title: "Batches", subtitle: "Production runs that carry passports and evidence." },
  components: { index: "2.3 · Product data", title: "Components (BOM)", subtitle: "Bill of materials linking products to materials and suppliers." },
  materials: { index: "2.4 · Product data", title: "Materials", subtitle: "Material records with standards, origin and verification." },
  suppliers: { index: "2.5 · Product data", title: "Suppliers & Facilities", subtitle: "The network behind every product, governed and verified." },
  evidence: { index: "3.1 · Evidence & claims", title: "Evidence Library", subtitle: "Certificates, reports and transactions backing your claims." },
  claims: { index: "3.6 · Evidence & claims", title: "Claims", subtitle: "Environmental and provenance statements, substantiated." },
  artisans: { index: "3.7 · Evidence & claims", title: "Artisans / Makers", subtitle: "Consent-based attribution of the people behind the product." },
  processes: { index: "2.6 · Product data", title: "Processes", subtitle: "Production steps across your facilities and partners." },
  passports: { index: "4.3 · Passport & publish", title: "Digital Product Passports", subtitle: "Preview, publish and share passports for every batch." },
  compliance: { index: "4.5 · Passport & publish", title: "Compliance Pack", subtitle: "Export batch documentation and keep a history of every export." },
  reports: { index: "5.3 · Operate", title: "Reports", subtitle: "Completeness, expiry and compliance reporting." },
  integrations: { index: "5.4 · Operate", title: "Integrations", subtitle: "Connect ERP, PLM and PIM systems into the graph." },
  settings: { index: "1.1 · Core setup", title: "Settings", subtitle: "Organisation profile, users, standards and defaults." },
};
