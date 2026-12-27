export type Role = "owner" | "editor" | "contributor";
export type WsState = "trial" | "active" | "lapsed" | "cancelled" | "suspended";
export type Assurance = "supplier" | "reviewed" | "independent";

export interface User { id: string; name: string; email: string; role: Role; wsId: string | null; platformAdmin?: boolean; lastSignIn: string; disabled?: boolean }
export interface Workspace { id: string; name: string; country: string; address: string; state: WsState; plan?: "Starter" | "Growth" | "Scale"; trialEnds: string; createdAt: string; lastActive: string; note?: string; customKinds?: { material: string[]; component: string[] }; hiddenKinds?: string[]; requireApproval?: boolean; /** Company identifier the EU registry asks for, such as an EORI number. */ operatorId?: string }
export interface Factory { id: string; wsId: string; name: string; country: string; address: string; contact: string; role: string; roles?: string[]; /** Site identifier the EU registry asks for. */ facilityId?: string; /** Owner approved: the name may appear on public passports. */ shareName?: boolean; archived?: boolean }
export interface Artisan {
  id: string; wsId: string; publicName: string; code: string; role: string; factoryId: string; story: string;
  photo?: string; video?: string;
  /** Artisans make it, designers design it. Same profile, same consent. */
  kind?: "artisan" | "designer"; years?: number; expertise?: string;
  /** An ID was seen and the person is 18 or over. Only the fact is stored, with who checked and when. */
  idCard?: boolean; idBy?: string; idAt?: string;
  /** The signed form. Consent cannot be given without it. */
  consentFile?: string; consentBy?: string; consentAt?: string;
  consent: "given" | "withdrawn" | "none"; visibility: "name" | "photo" | "all";
  archived?: boolean; archivedAt?: string;
}
export interface Material { id: string; wsId: string; shareSupplier?: boolean; name: string; type: "material" | "component"; origin: string; composition?: string; kind?: string; kindOther?: string; facts?: Record<string, string>; care?: string; recycling?: string; repair?: string; disassembly?: string; archived?: boolean; updatedAt: string }
export interface Evidence {
  id: string; wsId: string; name: string; type: string; assurance: Assurance; issuer: string; reportNo: string;
  validUntil: string; visibility?: "public" | "internal"; factoryIds?: string[]; recordIds?: string[]; materialIds?: string[]; file?: string; fileName?: string; reviewedBy?: string; reviewedRole?: string; reviewedAt?: string; archived?: boolean; updatedAt: string;
}
export interface Claim { id: string; wsId: string; statement: string; productIds: string[]; materialIds?: string[]; evidenceIds: string[]; archived?: boolean; updatedAt: string }
export interface ProductRecord {
  id: string; wsId: string; kind: "product" | "batch"; name: string; category: string; code: string; productionDate: string;
  dimensions: string; weight: string; factoryId: string; materialIds: string[]; substances: "" | "none" | "present"; substancesNote: string;
  care: string; recycling: string; repair: string; disassembly: string; quantity: string; batchCode: string;
  artisanIds: string[]; notes: string; image?: string; gtin?: string; parentId?: string; archived?: boolean; updatedAt: string;
}
export interface Snapshot {
  org: string; name: string; category: string; code: string; kind: "product" | "batch"; productionDate: string; dimensions: string; weight: string;
  factory: string; factoryCountry: string; materials: { name: string; type: string; origin: string; composition?: string; kind?: string; facts?: { label: string; value: string }[] }[]; substances: string;
  care: string; recycling: string; repair: string; disassembly: string; quantity: string; batchCode: string; image?: string; gtin?: string;
  documents?: { id?: string; name: string; type: string; issuer: string; validUntil: string; assurance: string }[];
  /** Who and what was approved with this version. Media is a fingerprint, so a swapped photo waits for the next version. */
  people?: { id: string; name: string; role: string; story: string; kind?: Artisan["kind"]; years?: number; expertise?: string; visibility: Artisan["visibility"]; photo?: string; video?: string }[];
  claims?: { id: string; statement: string }[];
}
export interface Approval { id: string; wsId: string; recordId: string; hash: string; requestedBy: string; requestedByName: string; requestedAt: string; note?: string; status: "pending" | "approved" | "rejected" | "withdrawn"; decidedBy?: string; decidedByName?: string; decidedAt?: string; decisionNote?: string; reviewed?: string[] }
export interface Version { n: number; publishedAt: string; signerName: string; signerRole: string; declaration: string; snapshot: Snapshot; approval?: { by: string; at: string; requestedBy: string } }
export interface Passport {
  id: string; wsId: string; recordId: string; status: "published" | "revoked"; versions: Version[]; views: number;
  revokedAt?: string; revokeReason?: string; dismissedHash?: string; dismissReason?: string;
}
export interface Pack { id: string; wsId: string; name: string; passports: { id: string; version: number }[]; createdBy: string; createdAt: string; expiresAt: string; file: string }
export interface AuditEntry { id: string; wsId: string | null; actor: string; action: string; detail: string; at: string; support?: boolean }
export type ReqLang = "en" | "de" | "pt" | "it";
export type RequestStatus = "sent" | "opened" | "in_progress" | "submitted" | "returned" | "accepted" | "cancelled";
/** One thing asked of a supplier. A document is uploaded, an answer is typed. */
export interface RequestItem {
  id: string; kind: "document" | "answer"; label: string; targetKind: "material" | "factory"; targetId: string; targetName?: string;
  docType?: string; field?: "origin" | "composition";
  answer?: string; file?: string; fileName?: string; issuer?: string; reportNo?: string; validUntil?: string;
  unavailable?: boolean; unavailableNote?: string; accepted?: boolean;
}
export interface Supplier {
  id: string; wsId: string; name: string; email: string; contactPerson?: string; country: string; lang: ReqLang;
  /** What they supply, in plain words. */
  supplies: string; factoryIds: string[]; notes?: string; archived?: boolean; createdAt: string;
}
export interface SupplierRequest {
  supplierId?: string;
  id: string; wsId: string; token: string; supplierName: string; supplierEmail: string; lang: ReqLang; message?: string;
  items: RequestItem[]; status: RequestStatus; createdBy: string; createdByName: string; createdAt: string; expiresAt: string;
  openedAt?: string; submittedAt?: string; decidedAt?: string; decidedByName?: string; returnNote?: string; lastReminderAt?: string; reminders?: number;
}
export interface DB {
  users: User[]; workspaces: Workspace[]; factories: Factory[]; artisans: Artisan[]; materials: Material[]; evidence: Evidence[];
  claims: Claim[]; records: ProductRecord[]; passports: Passport[]; packs: Pack[]; audit: AuditEntry[]; approvals?: Approval[]; requests?: SupplierRequest[]; suppliers?: Supplier[];
  settings: { trialDays: number; declaration: string };
}
export interface Session { userId: string | null; wsId: string | null; viewAs?: { wsId: string; mode: "read" | "edit"; reason?: string } | null; dismissedChecklist?: Record<string, boolean> }
