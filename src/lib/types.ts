export type Role = "owner" | "admin" | "editor" | "viewer";
export type WsState = "trial" | "active" | "lapsed" | "cancelled" | "suspended";
export type Assurance = "supplier" | "reviewed" | "independent";

export interface User { id: string; name: string; email: string; role: Role; wsId: string | null; platformAdmin?: boolean; lastSignIn: string; disabled?: boolean }
export interface Workspace { id: string; name: string; country: string; address: string; state: WsState; trialEnds: string; createdAt: string; lastActive: string; note?: string; customKinds?: { material: string[]; component: string[] }; hiddenKinds?: string[] }
export interface Factory { id: string; wsId: string; name: string; country: string; address: string; contact: string; role: string; roles?: string[]; archived?: boolean }
export interface Artisan {
  id: string; wsId: string; publicName: string; code: string; role: string; factoryId: string; story: string;
  photo?: string; video?: string; idCard?: boolean; consentForm?: boolean;
  consent: "given" | "withdrawn" | "none"; visibility: "name" | "photo" | "all";
  archived?: boolean; archivedAt?: string;
}
export interface Material { id: string; wsId: string; name: string; type: "material" | "component"; origin: string; composition?: string; kind?: string; kindOther?: string; facts?: Record<string, string>; care?: string; recycling?: string; repair?: string; disassembly?: string; archived?: boolean; updatedAt: string }
export interface Evidence {
  id: string; wsId: string; name: string; type: string; assurance: Assurance; issuer: string; reportNo: string;
  validUntil: string; factoryIds?: string[]; recordIds?: string[]; materialIds?: string[]; file?: string; fileName?: string; reviewedBy?: string; reviewedRole?: string; reviewedAt?: string; archived?: boolean; updatedAt: string;
}
export interface Claim { id: string; wsId: string; statement: string; productIds: string[]; materialIds?: string[]; evidenceIds: string[]; archived?: boolean; updatedAt: string }
export interface ProductRecord {
  id: string; wsId: string; kind: "product" | "batch"; name: string; category: string; code: string; productionDate: string;
  dimensions: string; weight: string; factoryId: string; materialIds: string[]; substances: "" | "none" | "present"; substancesNote: string;
  care: string; recycling: string; repair: string; disassembly: string; quantity: string; batchCode: string;
  artisanIds: string[]; notes: string; image?: string; archived?: boolean; updatedAt: string;
}
export interface Snapshot {
  org: string; name: string; category: string; code: string; kind: "product" | "batch"; productionDate: string; dimensions: string; weight: string;
  factory: string; factoryCountry: string; materials: { name: string; type: string; origin: string; composition?: string; kind?: string; facts?: { label: string; value: string }[] }[]; substances: string;
  care: string; recycling: string; repair: string; disassembly: string; quantity: string; batchCode: string; image?: string;
}
export interface Version { n: number; publishedAt: string; signerName: string; signerRole: string; declaration: string; snapshot: Snapshot }
export interface Passport {
  id: string; wsId: string; recordId: string; status: "published" | "revoked"; versions: Version[]; views: number;
  revokedAt?: string; revokeReason?: string; dismissedHash?: string; dismissReason?: string;
}
export interface Pack { id: string; wsId: string; name: string; passports: { id: string; version: number }[]; createdBy: string; createdAt: string; expiresAt: string; file: string }
export interface AuditEntry { id: string; wsId: string | null; actor: string; action: string; detail: string; at: string; support?: boolean }
export interface DB {
  users: User[]; workspaces: Workspace[]; factories: Factory[]; artisans: Artisan[]; materials: Material[]; evidence: Evidence[];
  claims: Claim[]; records: ProductRecord[]; passports: Passport[]; packs: Pack[]; audit: AuditEntry[];
  settings: { trialDays: number; declaration: string };
}
export interface Session { userId: string | null; wsId: string | null; viewAs?: { wsId: string; mode: "read" | "edit"; reason?: string } | null; dismissedChecklist?: Record<string, boolean> }
