import { useState } from "react";
import { AlertTriangle, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { AI_FAIL_TEXT, AiError, aiAvailable, readCertificate, type CertResult, type Conf } from "@/lib/ai";
import { daysFromNow, fmtDate } from "@/lib/rules";
import { Button, Chip } from "@/components/ui/ui";

const MAX = 4_200_000; // keeps the request under the host's size limit
const confTone = (c?: Conf) => (c === "high" ? "green" : "amber") as "green" | "amber";

/** Reads an attached certificate with AI and hands the details back to the form. A person always checks and saves. */
export function CertificateReader({ source, company, onRead, onSample }: { source?: string; company: string; onRead: (r: CertResult) => void; onSample?: () => void }) {
  const [state, setState] = useState<"idle" | "reading" | "done" | "error">("idle"); const [r, setR] = useState<CertResult | null>(null); const [msg, setMsg] = useState("");
  if (!aiAvailable) return null;
  const run = async () => {
    if (!source) return; if (source.length > MAX) { setMsg(AI_FAIL_TEXT.large); setState("error"); return; }
    setState("reading"); setMsg("");
    try { const out = await readCertificate(source, "", company); setR(out); if (!out.isReadable) { setMsg("This file does not look like a readable certificate. Try a sharper photo or the original PDF, or fill the details in by hand."); setState("error"); return; } onRead(out); setState("done"); }
    catch (e) { setMsg(AI_FAIL_TEXT[e instanceof AiError ? e.kind : "model"]); setState("error"); }
  };
  const left = r?.validUntil ? daysFromNow(r.validUntil) : null;
  const rows: { key: "issuer" | "reportNo" | "validUntil"; label: string; value: string }[] = r ? [
    { key: "issuer", label: "Issuer", value: r.issuer }, { key: "reportNo", label: "Number", value: r.reportNo }, { key: "validUntil", label: "Valid until", value: r.validUntil ? fmtDate(r.validUntil) : "" },
  ] : [];

  if (!source) return <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground"><Sparkles className="size-4 text-primary" aria-hidden />Attach a document and AEhsas can read the issuer, number and expiry date for you.{onSample && <button type="button" onClick={onSample} className="font-medium text-primary underline underline-offset-2">Try a sample certificate</button>}</div>;

  return (
    <div className="rounded-2xl border border-primary/25 bg-primary-soft/40 p-4" aria-live="polite">
      {state === "idle" && <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-start gap-3"><Sparkles className="mt-0.5 size-5 text-primary" aria-hidden /><div><p className="text-sm font-medium">Read this document with AEhsas AI</p><p className="text-sm text-muted-foreground">Fills in the issuer, number and expiry date. You check everything before you save.</p></div></div><Button onClick={run}>Read document</Button></div>}
      {state === "reading" && <p role="status" className="flex items-center gap-2 text-sm font-medium"><Loader2 className="size-4 animate-spin text-primary" aria-hidden />Reading the document. This takes a few seconds.</p>}
      {state === "error" && <div className="flex flex-wrap items-center justify-between gap-3"><p role="alert" className="flex items-start gap-2 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />{msg}</p><Button variant="outline" onClick={run}><RotateCcw className="size-4" />Try again</Button></div>}
      {state === "done" && r && <div>
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-primary" aria-hidden />Read by AEhsas AI. Check each detail before you save.</p><button type="button" onClick={run} className="text-sm font-medium text-primary underline underline-offset-2">Read again</button></div>
        <dl className="mt-3 divide-y divide-border/70 rounded-xl bg-card text-sm">
          {rows.map((x) => <div key={x.key} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-3.5 py-2.5"><dt className="w-24 shrink-0 text-muted-foreground">{x.label}</dt><dd className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-2"><span className="min-w-0"><span className="font-medium">{x.value || "Not found"}</span>{r.quotes?.[x.key] && x.value && <span className="mt-0.5 block text-xs text-muted-foreground">From the document: {r.quotes[x.key]}</span>}</span>{x.value && <Chip tone={confTone(r.confidence?.[x.key])}>{r.confidence?.[x.key] === "high" ? "Clear" : "Check this"}</Chip>}</dd></div>)}
        </dl>
        {(left !== null && left < 0) && <p className="mt-3 flex items-start gap-2 text-sm text-destructive"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />This document expired on {fmtDate(r.validUntil)}.</p>}
        {(left !== null && left >= 0 && left <= 90) && <p className="mt-3 flex items-start gap-2 text-sm text-warning"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />This document expires in {left} day{left === 1 ? "" : "s"}.</p>}
        {r.notes?.map((n, i) => <p key={i} className="mt-2 flex items-start gap-2 text-sm text-muted-foreground"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />{n}</p>)}
        <p className="mt-3 text-xs text-muted-foreground">AEhsas AI reads what is printed. It cannot tell whether a certificate is genuine. AEhsas does not verify evidence.</p>
      </div>}
    </div>
  );
}
