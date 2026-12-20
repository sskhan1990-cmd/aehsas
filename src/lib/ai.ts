import { authEnabled, supabase } from "@/lib/supabase";

export type Conf = "high" | "medium" | "low";
export interface CertResult {
  isReadable: boolean; name: string; type: string; issuer: string; reportNo: string; validUntil: string;
  holder?: string; issueDate?: string; scope?: string; language?: string;
  confidence?: Partial<Record<"name" | "issuer" | "reportNo" | "validUntil", Conf>>;
  quotes?: Partial<Record<"issuer" | "reportNo" | "validUntil" | "holder", string>>;
  notes: string[];
}
export interface SheetMap { sheets: { source: string; target: "Products" | "Materials" | "Components" | "Artisans" | "skip"; headerRow: number; reason?: string; derived?: { row: number; to: string; value: string }[]; columns: { index: number; to: string; confidence: Conf; valueMap?: Record<string, string> }[] }[]; notes?: string[] }

export type AiFail = "off" | "signin" | "limit" | "large" | "type" | "model" | "offline";
export class AiError extends Error { constructor(public kind: AiFail) { super(kind); } }

/** Plain words for every way the AI can be unavailable, so nobody sees a raw error. */
export const AI_FAIL_TEXT: Record<AiFail, string> = {
  off: "AEhsas AI is not switched on for this workspace yet.",
  signin: "Please sign in again to use AEhsas AI.",
  limit: "You have used a lot of AEhsas AI reads this hour. Try again in a little while.",
  large: "This file is too large for AEhsas AI. Use a file under 3 MB.",
  type: "AEhsas AI works with PDF files and photos (JPG, PNG, WebP).",
  model: "AEhsas AI could not read this file just now. Fill the details in by hand, or try again.",
  offline: "Could not reach AEhsas AI. Check your connection and try again.",
};

export const aiAvailable = authEnabled;

async function call<T>(body: object): Promise<T> {
  if (!authEnabled || !supabase) throw new AiError("off");
  const { data } = await supabase.auth.getSession(); const token = data.session?.access_token;
  if (!token) throw new AiError("signin");
  let r: Response;
  try { r = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) }); } catch { throw new AiError("offline"); }
  if (r.ok) return ((await r.json()) as { result: T }).result;
  const code = r.status === 503 || r.status === 404 ? "off" : r.status === 401 ? "signin" : r.status === 429 ? "limit" : r.status === 413 ? "large" : r.status === 415 ? "type" : "model";
  throw new AiError(code);
}

export const readCertificate = (file: string, fileName: string, company: string) => call<CertResult>({ task: "certificate", file, fileName, company });
export const mapSpreadsheet = (sheets: unknown[], targets: unknown) => call<SheetMap>({ task: "sheet", sheets, targets });
