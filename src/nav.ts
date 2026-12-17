import { LayoutDashboard, Package, Layers, Factory, Users, FileCheck2, BadgeCheck, QrCode, PackageCheck, BarChart3, Settings, type LucideIcon } from "lucide-react";
import type { Role } from "./lib/types";

export interface NavItem { path: string; label: string; icon: LucideIcon; roles?: Role[] }
export interface NavGroup { label?: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { items: [{ path: "/", label: "Dashboard", icon: LayoutDashboard }] },
  { label: "Product data", items: [
    { path: "/products", label: "Products", icon: Package },
    { path: "/materials", label: "Materials", icon: Layers },
    { path: "/factories", label: "Factories", icon: Factory },
    { path: "/artisans", label: "Artisans", icon: Users },
  ] },
  { label: "Proof", items: [
    { path: "/evidence", label: "Evidence", icon: FileCheck2 },
    { path: "/claims", label: "Claims", icon: BadgeCheck },
  ] },
  { label: "Publish", items: [
    { path: "/passports", label: "Passports", icon: QrCode },
    { path: "/packs", label: "Compliance packs", icon: PackageCheck },
    { path: "/reports", label: "Reports", icon: BarChart3 },
  ] },
];
export const SETTINGS_ITEM: NavItem = { path: "/settings", label: "Settings", icon: Settings };
