import { useMemo } from "react";
import { useDB, useMe } from "@/lib/store";
import { recordStatus, needsReissue } from "@/lib/rules";
import type { Passport, ProductRecord } from "@/lib/types";
import { Chip } from "@/components/ui/ui";
import { RefreshCw } from "lucide-react";

/** All data for the active workspace. */
export function useWs() {
  const db = useDB(); const me = useMe(); const w = me.wsId;
  return useMemo(() => ({
    db, me,
    factories: db.factories.filter((x) => x.wsId === w),
    artisans: db.artisans.filter((x) => x.wsId === w),
    materials: db.materials.filter((x) => x.wsId === w),
    evidence: db.evidence.filter((x) => x.wsId === w),
    claims: db.claims.filter((x) => x.wsId === w),
    records: db.records.filter((x) => x.wsId === w),
    passports: db.passports.filter((x) => x.wsId === w),
    packs: db.packs.filter((x) => x.wsId === w),
    requests: (db.requests ?? []).filter((x) => x.wsId === w),
    suppliers: (db.suppliers ?? []).filter((x) => x.wsId === w),
    audit: db.audit.filter((x) => x.wsId === w),
    users: db.users.filter((x) => x.wsId === w),
    canWrite: !!me.ws && (me.ws.state === "trial" || me.ws.state === "active") && me.viewAs?.mode !== "read",
  }), [db, me]);
}

export function RecordChip({ r }: { r: ProductRecord }) {
  const { db } = useWs();
  const s = recordStatus(db, r);
  return (
    <span className="inline-flex items-center gap-1.5">
      {s.status === "draft" && <Chip>Draft</Chip>}
      {s.status === "ready" && <Chip tone="green">Ready to publish</Chip>}
      {s.status === "published" && <Chip tone="green">Live</Chip>}
      {s.status === "revoked" && <Chip tone="red">Revoked</Chip>}
      {s.reissue && <Chip tone="amber"><RefreshCw className="size-3" />Needs reissue</Chip>}
    </span>
  );
}
export function PassportChip({ p }: { p: Passport }) {
  const { db } = useWs();
  return (
    <span className="inline-flex items-center gap-1.5">
      {p.status === "published" ? <Chip tone="green">Live</Chip> : <Chip tone="red">Revoked</Chip>}
      {needsReissue(db, p) && <Chip tone="amber"><RefreshCw className="size-3" />Needs reissue</Chip>}
    </span>
  );
}
export const ReadOnlyNote = () => <p className="text-xs text-muted-foreground">You have read only access here.</p>;
