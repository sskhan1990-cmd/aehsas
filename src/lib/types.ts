export type Role = "owner" | "admin" | "editor" | "viewer";
export type Status = "draft" | "pending" | "review" | "active" | "verified" | "published" | "expired" | "missing";
export type Visibility = "public" | "limited" | "private";

export interface Org { id: string; name: string; industry: string | null; country: string | null }
export interface Product { id: string; org_id: string; code: string; name: string; sector: string; category: string | null; description: string | null; image_path: string | null; status: Status; updated_at: string; attributes: Record<string, string> | null }
export interface Supplier { id: string; org_id: string; name: string; type: string | null; tier: string | null; country: string | null; status: Status }
export interface Material { id: string; org_id: string; name: string; type: string | null; standard: string | null; origin: string | null; status: Status }
export interface Component { id: string; org_id: string; product_id: string; material_id: string | null; supplier_id: string | null; name: string; quantity: number | null; unit: string | null }
export interface Evidence { id: string; org_id: string; supplier_id: string | null; file_name: string; file_path: string; type: string | null; expires_on: string | null; status: Status; created_at: string }
export interface Claim { id: string; org_id: string; product_id: string | null; statement: string; type: string | null; status: Status }
export interface ClaimEvidence { claim_id: string; evidence_id: string }
export interface Batch { id: string; org_id: string; product_id: string; batch_code: string; quantity: number | null; manufactured_on: string | null; visibility: Visibility; public_id: string; factory_id: string | null; country_of_production: string | null; composition: string | null }
export type ConsentStatus = "granted" | "declined" | "withdrawn";
export interface Artisan { id: string; org_id: string; supplier_id: string | null; name: string; role: string | null; certification: string | null; anonymous: boolean; created_at: string }
export interface ArtisanConsent { id: string; artisan_id: string; status: ConsentStatus; allow_photo: boolean; allow_video: boolean; method: string | null; form_path: string | null; note: string | null; recorded_at: string }
export interface ArtisanMedia { id: string; artisan_id: string; kind: "photo" | "video"; file_name: string; file_path: string; caption: string | null; created_at: string }
export interface BatchArtisan { batch_id: string; artisan_id: string }
export interface ComplianceExport { id: string; kind: "single" | "multi"; batch_ids: string[]; file_name: string; file_path: string; created_at: string }
export interface PassportVersion { batch_id: string; version: number; published_at: string }
export interface AuditRow { id: number; user_id: string | null; action: string; entity: string; after: Record<string, unknown> | null; at: string }

export interface PublicPassportData {
  organisation: string;
  product: { name: string; category: string | null; description: string | null; image_path: string | null; declared?: Record<string, string> };
  batch: { code: string; manufactured_on: string | null; country_of_production?: string | null; composition?: string | null; factory?: { name: string; country: string | null } | null };
  components: { name: string; material: string | null; standard: string | null; origin: string | null; material_status: string | null }[];
  claims: { statement: string; type: string | null }[];
  artisans?: { name: string | null; role: string | null }[];
  version: number;
  published_at: string;
}
