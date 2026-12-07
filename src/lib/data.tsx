import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "./supabase";
import type { AuditRow, Org, Role } from "./types";
import type { Tables } from "./derive";

interface Ctx extends Tables {
  session: Session;
  orgs: Org[];
  org: Org | null;
  role: Role | null;
  canEdit: boolean;
  audit: AuditRow[];
  loading: boolean;
  setActiveOrg: (id: string) => void;
  reload: () => Promise<void>;
  /** Insert or update a row for the active organisation. Returns the saved row, or null after showing the error. */
  save: <T = { id: string }>(table: string, row: Record<string, unknown>, id?: string) => Promise<T | null>;
}

const DataCtx = createContext<Ctx | null>(null);
export const useData = () => {
  const c = useContext(DataCtx);
  if (!c) throw new Error("useData outside provider");
  return c;
};

const empty: Tables = { products: [], suppliers: [], materials: [], components: [], evidence: [], claims: [], claimEvidence: [], batches: [], versions: [], artisans: [], consents: [], media: [], batchArtisans: [], exports: [] };

export function DataProvider({ session, children }: { session: Session; children: ReactNode }) {
  const [orgs, setOrgs] = useState<(Org & { role: Role })[]>([]);
  const [activeId, setActiveId] = useState<string | null>(() => localStorage.getItem("aehsas.org"));
  const [tables, setTables] = useState<Tables>(empty);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrgs = useCallback(async () => {
    const { data, error } = await supabase.from("memberships").select("role, organisations(id,name,industry,country)");
    if (error) { toast.error(error.message); return [] as (Org & { role: Role })[]; }
    const list = (data ?? []).flatMap((m: any) => (m.organisations ? [{ ...m.organisations, role: m.role as Role }] : []));
    setOrgs(list);
    return list;
  }, []);

  const loadTables = useCallback(async (orgId: string) => {
    const q = (t: string, extra?: (b: any) => any) => {
      let b: any = supabase.from(t).select("*").eq("org_id", orgId);
      if (extra) b = extra(b);
      return b;
    };
    const [p, s, m, c, e, cl, ce, b, v, ar, co, me, ba, ex, a] = await Promise.all([
      q("products", (b) => b.order("created_at", { ascending: false })),
      q("suppliers"), q("materials"), q("components"),
      q("evidence", (b) => b.order("created_at", { ascending: false })),
      q("claims", (b) => b.order("created_at", { ascending: false })),
      q("claim_evidence"),
      q("batches", (b) => b.order("created_at", { ascending: false })),
      supabase.from("passport_versions").select("batch_id,version,published_at").eq("org_id", orgId),
      supabase.from("artisans").select("*").eq("org_id", orgId).order("created_at"),
      supabase.from("artisan_consents").select("id,artisan_id,status,allow_photo,allow_video,method,form_path,note,recorded_at").eq("org_id", orgId),
      supabase.from("artisan_media").select("*").eq("org_id", orgId).order("created_at", { ascending: false }),
      supabase.from("batch_artisans").select("batch_id,artisan_id").eq("org_id", orgId),
      supabase.from("compliance_exports").select("*").eq("org_id", orgId).order("created_at", { ascending: false }),
      supabase.from("audit_log").select("id,user_id,action,entity,after,at").eq("org_id", orgId).order("at", { ascending: false }).limit(50),
    ]);
    const firstError = [p, s, m, c, e, cl, ce, b, v, ar, co, me, ba, ex].find((r: any) => r.error);
    if (firstError) toast.error((firstError as any).error.message);
    setTables({
      products: p.data ?? [], suppliers: s.data ?? [], materials: m.data ?? [], components: c.data ?? [],
      evidence: e.data ?? [], claims: cl.data ?? [], claimEvidence: ce.data ?? [], batches: b.data ?? [], versions: v.data ?? [],
      artisans: ar.data ?? [], consents: co.data ?? [], media: me.data ?? [], batchArtisans: ba.data ?? [], exports: ex.data ?? [],
    });
    setAudit(a.data ?? []); // owners and admins only; empty for other roles
  }, []);

  const org = orgs.find((o) => o.id === activeId) ?? orgs[0] ?? null;

  const reload = useCallback(async () => {
    const list = await loadOrgs();
    const current = list.find((o) => o.id === (localStorage.getItem("aehsas.org") ?? "")) ?? list[0];
    if (current) await loadTables(current.id);
    setLoading(false);
  }, [loadOrgs, loadTables]);

  useEffect(() => { reload(); }, [reload, session.user.id]);

  const setActiveOrg = (id: string) => {
    localStorage.setItem("aehsas.org", id);
    setActiveId(id);
    loadTables(id);
  };

  const save: Ctx["save"] = async (table, row, id) => {
    if (!org) return null;
    const res: any = id
      ? await supabase.from(table).update(row).eq("id", id).select().single()
      : await supabase.from(table).insert({ ...row, org_id: org.id }).select().single();
    if (res.error) {
      toast.error(res.error.message);
      return null;
    }
    await loadTables(org.id);
    return res.data;
  };

  const role = org?.role ?? null;
  const value = useMemo<Ctx>(
    () => ({ ...tables, session, orgs, org, role, canEdit: role === "owner" || role === "admin" || role === "editor", audit, loading, setActiveOrg, reload, save }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tables, session, orgs, org, role, audit, loading],
  );
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}
