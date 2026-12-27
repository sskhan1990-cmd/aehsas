import { useSyncExternalStore } from "react";
import { landingType, supabase } from "./supabase";
import { applyAuth, clearAuth, loadCompany } from "./store";
import { refreshIfQuiet, syncStore } from "./cloud";
import { passwordProblem } from "./passwordRules";
import type { Role, WsState } from "./types";

export type Invite = { id: string; workspaceName: string; role: Role };
export type AuthStatus = "loading" | "load-failed" | "out" | "recovery" | "mfa-enrol" | "mfa-verify" | "no-company" | "ready";
export interface AuthInfo { status: AuthStatus; name: string; email: string; invites: Invite[]; blocked: string; invited: boolean }

let info: AuthInfo = { status: "loading", name: "", email: "", invites: [], blocked: "", invited: landingType === "invite" };
const subs = new Set<() => void>();
const set = (next: Partial<AuthInfo>) => { info = { ...info, ...next }; subs.forEach((s) => s()); };
export const useAuth = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => info);

const sb = () => { if (!supabase) throw new Error("Sign-in is not set up"); return supabase; };
let loadedFor = "";
let recovery = landingType === "invite" || landingType === "recovery";

/** Works out who is signed in and what they should see next. Safe to call at any time. */
export async function refresh() {
  const c = sb();
  const { data: { session } } = await c.auth.getSession();
  if (!session) { clearAuth(); set({ status: recovery ? "recovery" : "out", name: "", email: "", invites: [] }); return; }
  const user = session.user;
  const email = user.email ?? "";
  const name = String(user.user_metadata?.name ?? "").trim() || email;
  if (recovery) { set({ status: "recovery", name, email }); return; }

  const adminQ = await c.rpc("am_platform_admin");
  const isAdmin = adminQ.data === true;
  if (isAdmin) {
    // Platform admins must use two-step login. Until they have, they see nothing else.
    const aal = await c.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal.data?.currentLevel !== "aal2") { set({ status: aal.data?.nextLevel === "aal2" ? "mfa-verify" : "mfa-enrol", name, email }); return; }
  }

  const mem = await c.from("members").select("role, name, disabled, workspace:workspaces(id, name, country, address, state, trial_ends, created_at)").eq("user_id", user.id).eq("disabled", false).limit(1);
  const row = (mem.data ?? [])[0] as unknown as { role: Role; name: string; workspace: { id: string; name: string; country: string; address: string; state: WsState; trial_ends: string; created_at: string } } | undefined;

  if (row?.workspace) {
    const w = row.workspace;
    if (w.state === "suspended") {
      await c.auth.signOut(); clearAuth();
      set({ status: "out", blocked: "This workspace is suspended. Contact AEhsas support." }); return;
    }
    applyAuth({ id: user.id, name: row.name || name, email, platformAdmin: isAdmin, membership: { wsId: w.id, name: w.name, country: w.country, address: w.address, state: w.state, trialEnds: w.trial_ends, createdAt: w.created_at, role: row.role } });
    if (syncStore.get().loaded && info.status === "ready" && loadedFor === w.id + user.id) { void refreshIfQuiet(); return; }
    try { await loadCompany(w.id, user.id); loadedFor = w.id + user.id; } catch { set({ status: "load-failed", name, email }); return; }
    set({ status: "ready", name: row.name || name, email, invites: [], blocked: "" }); return;
  }
  if (isAdmin) { applyAuth({ id: user.id, name, email, platformAdmin: true, membership: null }); set({ status: "ready", name, email, invites: [], blocked: "" }); return; }

  const inv = await c.rpc("my_invites");
  const invites = ((inv.data ?? []) as { id: string; workspace_name: string; role: Role }[]).map((i) => ({ id: i.id, workspaceName: i.workspace_name, role: i.role }));
  set({ status: "no-company", name, email, invites, blocked: "" });
}

let started = false;
export function startAuth() {
  if (started || !supabase) return; started = true;
  supabase.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") recovery = true;
    if (["SIGNED_IN", "SIGNED_OUT", "PASSWORD_RECOVERY", "USER_UPDATED", "MFA_CHALLENGE_VERIFIED"].includes(event)) setTimeout(() => { void refresh(); }, 0);
  });
  void refresh();
}

const friendly = (m: string) => {
  const t = m.toLowerCase();
  if (t.includes("invalid login")) return "Those details did not match. Check your email and password.";
  if (t.includes("not confirmed")) return "Confirm your email first. Check your inbox for the link.";
  if (t.includes("rate") || t.includes("too many")) return "Too many attempts. Wait a minute and try again.";
  if (t.includes("password") && t.includes("characters")) return "Use at least 10 characters for your password.";
  if (t.includes("network") || t.includes("fetch")) return "Could not reach the server. Check your connection and try again.";
  return "Something went wrong. Try again.";
};

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await sb().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) return friendly(error.message);
  await refresh(); return null;
}

export async function forgotPassword(email: string): Promise<void> {
  await sb().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: window.location.origin + "/reset" });
}

export async function setNewPassword(password: string): Promise<string | null> {
  const problem = passwordProblem(password, info.email);
  if (problem) return problem;
  const { error } = await sb().auth.updateUser({ password });
  if (error) return friendly(error.message);
  recovery = false; set({ invited: false }); await refresh(); return null;
}

export async function createCompany(company: string, country: string, ownerName: string): Promise<string | null> {
  const { error } = await sb().rpc("create_workspace", { ws_name: company.trim(), ws_country: country, owner_name: ownerName.trim() });
  if (error) return "Could not create the company. Try again.";
  await refresh(); return null;
}

export async function joinInvite(invite: string, memberName: string): Promise<string | null> {
  const { error } = await sb().rpc("accept_invite", { invite, member_name: memberName.trim() });
  if (error) return "This invite is no longer valid. Ask the Owner to send a new one.";
  await refresh(); return null;
}

/** Two-step login. Used by platform admins now, and offered to everyone later. */
export async function mfaStart(): Promise<{ factorId: string; qr: string; secret: string } | string> {
  const c = sb();
  const f = await c.auth.mfa.listFactors();
  for (const x of f.data?.all ?? []) if (x.factor_type === "totp" && x.status === "unverified") await c.auth.mfa.unenroll({ factorId: x.id });
  const { data, error } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "AEhsas authenticator" });
  if (error || !data) return "Could not start setup. Try again.";
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}
export async function mfaFactorId(): Promise<string | null> {
  const f = await sb().auth.mfa.listFactors();
  return f.data?.totp?.[0]?.id ?? null;
}
export async function mfaVerify(factorId: string, code: string): Promise<string | null> {
  const { error } = await sb().auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\s/g, "") });
  if (error) return "That code did not work. Check the 6 digits and try again.";
  await refresh(); return null;
}
