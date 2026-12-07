export type Role = "owner" | "admin" | "editor" | "viewer";
export type Status = "draft" | "pending" | "review" | "active" | "verified" | "published" | "expired" | "missing";
export type Visibility = "public" | "limited" | "private";

export interface Org { id: string; name: string; industry: string | null; country: string | null }
export interface Product { id: string; org_id: string; code: string; name: string; sector: string; category: string | null; description: string | null; image_path: string | null; status: Status; updated_at: string }
export interface Supplier { id: string; org_id: string; name: string; type: string | null; tier: string | null; country: string | null; status: Status }
export interface Material { id: string; org_id: string; name: string; type: string | null; standard: string | null; origin: string | null; status: Status }
export interface Component { id: string; org_id: string; product_id: string; material_id: string | null; supplier_id: string | null; name: string; quantity: number | null; unit: string | null }
export interface Evidence { id: string; org_id: string; supplier_id: string | null; file_name: string; file_path: string; type: string | null; expires_on: string | null; status: Status; created_at: string }
export interface Claim { id: string; org_id: string; product_id: string | null; statement: string; type: string | null; status: Status }
export interface ClaimEvidence { claim_id: string; evidence_id: string }
export interface Batch { id: string; org_id: string; product_id: string; batch_code: string; quantity: number | null; manufactured_on: string | null; visibility: Visibility; public_id: string }
export interface PassportVersion { batch_id: string; version: number; published_at: string }
export interface AuditRow { id: number; user_id: string | null; action: string; entity: string; after: Record<string, unknown> | null; at: string }

export interface PublicPassportData {
  organisation: string;
  product: { name: string; category: string | null; description: string | null; image_path: string | null };
  batch: { code: string; manufactured_on: string | null };
  components: { name: string; material: string | null; standard: string | null; origin: string | null; material_status: string | null }[];
  claims: { statement: string; type: string | null }[];
  version: number;
  published_at: string;
}
