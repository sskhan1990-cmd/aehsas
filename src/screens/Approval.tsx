import { useEffect, useState } from "react";
import { Check, Clock, ShieldCheck, Undo2 } from "lucide-react";
import { useWs } from "./common";
import { decideApproval, requestApproval, withdrawApproval } from "@/lib/store";
import { approvalOf, canApprove, canPublish, evidenceForRecord, evidenceStatus, fmtDate, passportDiff, ROLE_LABEL } from "@/lib/rules";
import { Button, Checkbox, Chip, Modal, Textarea } from "@/components/ui/ui";

/** Where a request stands. Shown to everyone, only when something is in flight. */
export function ApprovalStatus({ recordId }: { recordId: string }) {
  const w = useWs(); const r = w.db.records.find((x) => x.id === recordId); if (!r) return null;
  const { state, approval: a } = approvalOf(w.db, r);
  if (state === "none") return null;
  const text: Record<string, string> = {
    pending: `Sent by ${a?.requestedByName} on ${fmtDate(a?.requestedAt ?? "")}. An Editor or Owner will review it.`,
    rejected: `${a?.decidedByName} asked for changes${a?.decisionNote ? `: ${a.decisionNote}` : "."}`,
    stale: "You changed it after sending. Send it again so the reviewer sees the latest.",
  };
  return (
    <div className="rounded-xl bg-muted p-3 text-sm">
      <Chip tone={state === "pending" ? "amber" : "grey"}>{state === "pending" ? "Awaiting approval" : state === "rejected" ? "Changes requested" : "Needs a new request"}</Chip>
      <p className="mt-1.5 text-muted-foreground">{text[state]}</p>
    </div>
  );
}

/** Contributors send and wait. Editors and Owners review what was sent to them. */
export function ApprovalAction({ recordId, disabled, hidden }: { recordId: string; disabled?: boolean; hidden?: boolean }) {
  const w = useWs(); const r = w.db.records.find((x) => x.id === recordId);
  const [ask, setAsk] = useState(false); const [rev, setRev] = useState(false);
  if (!r || hidden || !w.me.user) return null;
  const { state, approval: a } = approvalOf(w.db, r);
  const reviewer = canPublish(w.me.role);
  const mayDecide = !!a && state === "pending" && canApprove(w.db, { id: w.me.user.id, role: w.me.role, wsId: w.me.wsId }, a);
  if (reviewer && !mayDecide) return null;
  return (
    <>
      {reviewer ? <Button className="w-full" variant="outline" disabled={!w.canWrite} onClick={() => setRev(true)}><ShieldCheck className="size-4" />Review {a?.requestedByName}'s request</Button>
        : state === "pending" ? (
          <div className="space-y-2">
            <Button className="w-full" variant="outline" disabled><Clock className="size-4" />Waiting for approval</Button>
            {a && a.requestedBy === w.me.user.id && <Button className="w-full" variant="ghost" size="sm" onClick={() => withdrawApproval(a.id)}><Undo2 className="size-4" />Withdraw request</Button>}
          </div>
        ) : <Button className="w-full" disabled={disabled || !w.canWrite} onClick={() => setAsk(true)}><ShieldCheck className="size-4" />Send for approval</Button>}
      <RequestModal open={ask} onClose={() => setAsk(false)} recordId={recordId} />
      {a && <ReviewModal open={rev} onClose={() => setRev(false)} recordId={recordId} approvalId={a.id} />}
    </>
  );
}

function RequestModal({ open, onClose, recordId }: { open: boolean; onClose: () => void; recordId: string }) {
  const w = useWs(); const r = w.db.records.find((x) => x.id === recordId);
  const [note, setNote] = useState("");
  useEffect(() => { if (open) setNote(""); }, [open]);
  if (!r) return null;
  const ev = evidenceForRecord(w.db, r);
  const reviewers = w.users.filter((u) => canPublish(u.role) && !u.disabled);
  return (
    <Modal open={open} onClose={onClose} title="Send for approval" description={r.name}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={reviewers.length === 0} onClick={() => { requestApproval(recordId, note); onClose(); }}>Send for approval</Button></>}>
      <div className="space-y-4 text-sm">
        <p className="text-muted-foreground">Contributors cannot publish. An Editor or Owner checks this product and its documents, then publishes it. If you change the product after sending, send it again.</p>
        <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">Goes to</p><p className="font-semibold">{reviewers.length ? reviewers.map((u) => `${u.name} (${ROLE_LABEL[u.role]})`).join(", ") : "Nobody yet. Ask an Owner to add an Editor."}</p></div>
        <p className="text-muted-foreground">{ev.length} {ev.length === 1 ? "document" : "documents"} will be reviewed with it. They are notified in the app.</p>
        <label className="block"><span className="mb-1.5 block font-medium">Note for the reviewer (optional)</span><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example, the new test report is attached." /></label>
      </div>
    </Modal>
  );
}

function ReviewModal({ open, onClose, recordId, approvalId }: { open: boolean; onClose: () => void; recordId: string; approvalId: string }) {
  const w = useWs(); const r = w.db.records.find((x) => x.id === recordId); const a = (w.db.approvals ?? []).find((x) => x.id === approvalId);
  const [seen, setSeen] = useState<string[]>([]); const [note, setNote] = useState(""); const [err, setErr] = useState(""); const [ack, setAck] = useState(false);
  useEffect(() => { if (open) { setSeen([]); setNote(""); setErr(""); setAck(false); } }, [open]);
  if (!r || !a) return null;
  const ev = evidenceForRecord(w.db, r); const p = w.db.passports.find((x) => x.recordId === r.id);
  const changes = p ? passportDiff(w.db, p) : [];
  const all = ev.length === 0 || seen.length === ev.length;
  const send = (d: "approved" | "rejected") => { const x = decideApproval(a.id, d, note, seen, ack); if (x.ok) onClose(); else setErr(x.error ?? "You cannot decide on this one."); };
  return (
    <Modal open={open} onClose={onClose} wide title="Review before publishing" description={`${r.name}, sent by ${a.requestedByName}`}
      footer={<><Button variant="outline" disabled={!note.trim()} title={note.trim() ? undefined : "Add a note so they know what to fix"} onClick={() => send("rejected")}>Ask for changes</Button><Button variant="accent" disabled={!all || !ack} onClick={() => send("approved")}><Check className="size-4" />Approve and publish</Button></>}>
      <div className="space-y-5 text-sm">
        {a.note && <div className="rounded-xl bg-muted p-3"><p className="text-xs text-muted-foreground">Note from {a.requestedByName}</p><p>{a.note}</p></div>}
        <div>
          <p className="mb-2 font-semibold">Documents</p>
          {ev.length === 0 ? <p className="text-muted-foreground">No documents are linked to this product.</p> : (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {ev.map(({ e }) => { const s = evidenceStatus(e); return (
                <li key={e.id} className="flex items-center gap-3 px-3 py-2.5">
                  <Checkbox checked={seen.includes(e.id)} onChange={(v) => setSeen(v ? [...seen, e.id] : seen.filter((x) => x !== e.id))} label={<span className="font-medium">{e.name}</span>} />
                  <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">{e.visibility === "public" ? "Public" : "Internal"}<Chip tone={s === "valid" ? "green" : s === "expiring" ? "amber" : "red"}>{s === "valid" ? "Valid" : s === "expiring" ? "Expires soon" : "Expired"}</Chip></span>
                </li>); })}
            </ul>
          )}
          {ev.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Tick each document once you have opened and checked it.</p>}
        </div>
        {changes.length > 0 && (
          <div><p className="mb-2 font-semibold">What changes on the live passport</p>
            <ul className="space-y-1.5">{changes.map((c) => <li key={c.key} className="rounded-lg bg-muted px-3 py-2"><b>{c.label}</b><span className="block text-xs text-muted-foreground">{c.from} to {c.to}</span></li>)}</ul></div>
        )}
        <div className="rounded-xl bg-muted p-4"><Checkbox checked={ack} onChange={setAck} label={<span>{w.db.settings.declaration}<span className="mt-1 block text-xs text-muted-foreground">You sign this as {w.me.user?.name}, {ROLE_LABEL[w.me.role]}.</span></span>} /></div>
        <label className="block"><span className="mb-1.5 block font-medium">Your note (needed if you ask for changes)</span><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {err && <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 font-semibold text-destructive">{err}</p>}
      </div>
    </Modal>
  );
}
