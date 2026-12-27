import { useEffect, useState } from "react";
import { Check, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { supplierOpen, supplierSave, useDB } from "@/lib/store";
import { call, cloud } from "@/lib/cloud";
import { REQ_FIELDS, itemDone, requestStatus } from "@/lib/rules";
import type { ReqLang, RequestItem } from "@/lib/types";
import { Button, Card, Checkbox, Chip, Field, FileDrop, Input, Segmented, Textarea } from "@/components/ui/ui";

/** Placeholder wording for the supplier page. A native speaker should review each language before launch. */
const T: Record<ReqLang, Record<string, string>> = {
  en: { lang: "Language", hello: "{ws} needs a few things from you", intro: "Please provide the items below. You do not need an account. You can save your progress and come back with the same link.", msg: "Message from {name}", changes: "{ws} asks for changes:", for: "For", document: "Document", answer: "Answer", upload: "Upload the file", hint: "PDF or image, up to 4 MB.", issuer: "Issued by", report: "Certificate or report number", valid: "Valid until", validHint: "Leave empty if it does not expire.", cant: "I cannot provide this", why: "Why not (optional)", answerLabel: "Your answer", progress: "{n} of {t} done", save: "Save and finish later", submit: "Send to {ws}", saved: "Saved. Use the same link to come back.", need: "Finish every item, or mark the ones you cannot provide.", privacy: "We keep your email address and uploads only to pass them to {ws}. No account is created.", thanks: "Thank you", thanksBody: "{ws} has received your answers and will review them. You can close this page.", edit: "Change my answers", expired: "This link has expired", expiredBody: "Ask {ws} to send you a new link.", cancelled: "This request was cancelled", invalid: "This link is not valid", invalidBody: "Check that you copied the whole link from the email." },
  de: { lang: "Sprache", hello: "{ws} benötigt ein paar Angaben von Ihnen", intro: "Bitte stellen Sie die folgenden Punkte bereit. Sie brauchen kein Konto. Sie können Ihren Fortschritt speichern und mit demselben Link später weitermachen.", msg: "Nachricht von {name}", changes: "{ws} bittet um Änderungen:", for: "Für", document: "Dokument", answer: "Angabe", upload: "Datei hochladen", hint: "PDF oder Bild, bis 4 MB.", issuer: "Ausgestellt von", report: "Zertifikats- oder Berichtsnummer", valid: "Gültig bis", validHint: "Leer lassen, wenn es nicht abläuft.", cant: "Ich kann das nicht liefern", why: "Grund (optional)", answerLabel: "Ihre Antwort", progress: "{n} von {t} erledigt", save: "Speichern und später fortfahren", submit: "An {ws} senden", saved: "Gespeichert. Mit demselben Link können Sie weitermachen.", need: "Bitte jeden Punkt ausfüllen oder als nicht lieferbar markieren.", privacy: "Wir speichern Ihre E-Mail-Adresse und Ihre Uploads nur, um sie an {ws} weiterzugeben. Es wird kein Konto angelegt.", thanks: "Vielen Dank", thanksBody: "{ws} hat Ihre Angaben erhalten und prüft sie. Sie können diese Seite schließen.", edit: "Meine Angaben ändern", expired: "Dieser Link ist abgelaufen", expiredBody: "Bitten Sie {ws}, Ihnen einen neuen Link zu senden.", cancelled: "Diese Anfrage wurde zurückgezogen", invalid: "Dieser Link ist ungültig", invalidBody: "Prüfen Sie, ob Sie den ganzen Link aus der E-Mail kopiert haben." },
  pt: { lang: "Idioma", hello: "{ws} precisa de algumas informações suas", intro: "Envie os itens abaixo. Não precisa de criar conta. Pode guardar o progresso e voltar com o mesmo link.", msg: "Mensagem de {name}", changes: "{ws} pede alterações:", for: "Para", document: "Documento", answer: "Informação", upload: "Carregar o ficheiro", hint: "PDF ou imagem, até 4 MB.", issuer: "Emitido por", report: "Número do certificado ou relatório", valid: "Válido até", validHint: "Deixe vazio se não expirar.", cant: "Não consigo fornecer", why: "Motivo (opcional)", answerLabel: "A sua resposta", progress: "{n} de {t} concluídos", save: "Guardar e continuar mais tarde", submit: "Enviar para {ws}", saved: "Guardado. Use o mesmo link para voltar.", need: "Preencha todos os itens ou marque os que não consegue fornecer.", privacy: "Guardamos o seu email e os ficheiros apenas para os entregar a {ws}. Não é criada nenhuma conta.", thanks: "Obrigado", thanksBody: "{ws} recebeu as suas respostas e vai analisá-las. Pode fechar esta página.", edit: "Alterar as minhas respostas", expired: "Este link expirou", expiredBody: "Peça a {ws} que lhe envie um novo link.", cancelled: "Este pedido foi cancelado", invalid: "Este link não é válido", invalidBody: "Confirme que copiou o link completo do email." },
  it: { lang: "Lingua", hello: "{ws} ha bisogno di alcune informazioni da parte vostra", intro: "Fornite gli elementi qui sotto. Non serve un account. Potete salvare i progressi e tornare con lo stesso link.", msg: "Messaggio di {name}", changes: "{ws} chiede modifiche:", for: "Per", document: "Documento", answer: "Informazione", upload: "Carica il file", hint: "PDF o immagine, fino a 4 MB.", issuer: "Rilasciato da", report: "Numero del certificato o del rapporto", valid: "Valido fino al", validHint: "Lasciare vuoto se non scade.", cant: "Non posso fornirlo", why: "Motivo (facoltativo)", answerLabel: "La vostra risposta", progress: "{n} di {t} completati", save: "Salva e continua più tardi", submit: "Invia a {ws}", saved: "Salvato. Usate lo stesso link per tornare.", need: "Completate ogni elemento o segnalate quelli che non potete fornire.", privacy: "Conserviamo la vostra email e i file solo per consegnarli a {ws}. Non viene creato alcun account.", thanks: "Grazie", thanksBody: "{ws} ha ricevuto le vostre risposte e le esaminerà. Potete chiudere questa pagina.", edit: "Modifica le mie risposte", expired: "Questo link è scaduto", expiredBody: "Chiedete a {ws} di inviarvi un nuovo link.", cancelled: "Questa richiesta è stata annullata", invalid: "Questo link non è valido", invalidBody: "Controllate di aver copiato il link completo dall'email." },
};

/** File box wording and the standard document and detail names, so a request that uses the defaults reads fully in the supplier's language. */
const X: Record<ReqLang, Record<string, string>> = {
  en: { drop: "Drop a file or click to upload", replace: "Replace", remove: "Remove", file: "File attached", image: "Image attached", tooLarge: "File is too large. Keep it under 4 MB.", "FSC or PEFC certificate": "FSC or PEFC certificate", "Test report": "Test report", "Supplier declaration": "Supplier declaration", "ISO or audit certificate": "ISO or audit certificate", "Other document": "Other document", "Country of origin": "Country of origin", Composition: "Composition" },
  de: { drop: "Datei hierher ziehen oder klicken", replace: "Ersetzen", remove: "Entfernen", file: "Datei angehängt", image: "Bild angehängt", tooLarge: "Die Datei ist zu groß. Maximal 4 MB.", "FSC or PEFC certificate": "FSC- oder PEFC-Zertifikat", "Test report": "Prüfbericht", "Supplier declaration": "Lieferantenerklärung", "ISO or audit certificate": "ISO- oder Audit-Zertifikat", "Other document": "Anderes Dokument", "Country of origin": "Herkunftsland", Composition: "Zusammensetzung" },
  pt: { drop: "Largue um ficheiro ou clique para carregar", replace: "Substituir", remove: "Remover", file: "Ficheiro anexado", image: "Imagem anexada", tooLarge: "O ficheiro é demasiado grande. Máximo de 4 MB.", "FSC or PEFC certificate": "Certificado FSC ou PEFC", "Test report": "Relatório de ensaio", "Supplier declaration": "Declaração do fornecedor", "ISO or audit certificate": "Certificado ISO ou de auditoria", "Other document": "Outro documento", "Country of origin": "País de origem", Composition: "Composição" },
  it: { drop: "Trascinate un file o fate clic per caricare", replace: "Sostituisci", remove: "Rimuovi", file: "File allegato", image: "Immagine allegata", tooLarge: "Il file è troppo grande. Massimo 4 MB.", "FSC or PEFC certificate": "Certificato FSC o PEFC", "Test report": "Rapporto di prova", "Supplier declaration": "Dichiarazione del fornitore", "ISO or audit certificate": "Certificato ISO o di audit", "Other document": "Altro documento", "Country of origin": "Paese di origine", Composition: "Composizione" },
};
(Object.keys(T) as ReqLang[]).forEach((l) => Object.assign(T[l], X[l]));
const LANGS: { value: ReqLang; label: string }[] = [{ value: "en", label: "English" }, { value: "de", label: "Deutsch" }, { value: "pt", label: "Português" }, { value: "it", label: "Italiano" }];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const extOf = (url: string) => (url.startsWith("data:application/pdf") ? "pdf" : url.startsWith("data:image/png") ? "png" : "jpg");

function Frame({ children, lang, setLang }: { children: React.ReactNode; lang: ReqLang; setLang?: (l: ReqLang) => void }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-2xl flex-wrap items-center gap-4 px-6 py-6">
        <div className="flex size-8 items-center justify-center rounded-lg bg-foreground"><ShieldCheck className="size-5 text-white" /></div><span className="font-semibold">AEhsas</span>
        {setLang && <div className="ml-auto max-w-full min-w-0"><Segmented label={T[lang].lang} value={lang} onChange={setLang} options={LANGS} /></div>}
      </header>
      <main className="mx-auto max-w-2xl px-6 pb-16">{children}</main>
    </div>
  );
}
const Notice = ({ lang, icon, title, body }: { lang: ReqLang; icon: React.ReactNode; title: string; body?: string }) => (
  <Frame lang={lang}><Card className="mt-10 p-10 text-center"><div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">{icon}</div><h1 className="text-xl font-semibold tracking-tight">{title}</h1>{body && <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{body}</p>}</Card></Frame>
);

/** What the supplier's page needs, whichever place it comes from. */
type View = { org: string; lang: ReqLang; status: string; message?: string; from?: string; returnNote?: string; items: RequestItem[] };
export function Supply({ token }: { token: string }) {
  const db = useDB(); const local = (db.requests ?? []).find((r) => r.token === token); const [remote, setRemote] = useState<View | null | "loading" | "error">("loading");
  const fetchIt = async () => { const x = await call("supply_get", { tok: token }); setRemote(x.error ? "error" : x.data ?? null); };
  useEffect(() => { if (cloud) void fetchIt(); else supplierOpen(token); }, [token]); // eslint-disable-line
  if (cloud && remote === "loading") return <Notice lang="en" icon={<Clock className="size-6" />} title="Loading" />;
  if (cloud && remote === "error") return <Notice lang="en" icon={<Clock className="size-6" />} title="Could not open this page" body="Check your connection and reload." />;
  const view: View | null = cloud ? (remote as View | null) : local ? { org: db.workspaces.find((w) => w.id === local.wsId)?.name ?? "", lang: local.lang, status: requestStatus(local), message: local.message, from: local.createdByName, returnNote: local.returnNote, items: local.items.map((i) => ({ ...i, targetName: i.targetName ?? (i.targetKind === "factory" ? db.factories : db.materials).find((x) => x.id === i.targetId)?.name })) } : null;
  if (!view) return <Notice lang="en" icon={<Clock className="size-6" />} title={T.en.invalid} body={T.en.invalidBody} />;
  const send = async (items: RequestItem[], submit: boolean) => { if (!cloud) return supplierSave(token, items, submit); const x = await call("supply_save", { tok: token, new_items: items, submit }); if (!x.error && submit) await fetchIt(); return { ok: !x.error, error: x.error }; };
  return <SupplyForm key={view.status} token={token} req={view} store={send} />;
}
function SupplyForm({ token, req, store }: { token: string; req: View; store: (items: RequestItem[], submit: boolean) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string } }) {
  const [lang, setLangState] = useState<ReqLang>(() => { try { const l = localStorage.getItem(`aehsas.supply.lang.${token}`) as ReqLang | null; if (l && l in T) return l; } catch { /* ignore */ } return req.lang; });
  const setLang = (l: ReqLang) => { setLangState(l); try { localStorage.setItem(`aehsas.supply.lang.${token}`, l); } catch { /* ignore */ } }; const [items, setItems] = useState<RequestItem[]>(req.items); const [editing, setEditing] = useState(false); const [saved, setSaved] = useState(false); const [tried, setTried] = useState(false); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const t = T[lang]; const ws = req.org;
  const st = req.status;
  if (st === "expired") return <Notice lang={lang} icon={<Clock className="size-6" />} title={t.expired} body={fill(t.expiredBody, { ws })} />;
  if (st === "cancelled") return <Notice lang={lang} icon={<Clock className="size-6" />} title={t.cancelled} body={fill(t.expiredBody, { ws })} />;
  if ((st === "submitted" && !editing) || st === "accepted") return (
    <Frame lang={lang} setLang={setLang}><Card className="mt-6 p-10 text-center"><div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-success-soft text-success"><CheckCircle2 className="size-6" /></div>
      <h1 className="text-xl font-semibold tracking-tight">{t.thanks}</h1><p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{fill(t.thanksBody, { ws })}</p>
      {st === "submitted" && <Button className="mt-6" variant="outline" onClick={() => setEditing(true)}>{t.edit}</Button>}</Card></Frame>
  );
  const upd = (id: string, p: Partial<RequestItem>) => { setSaved(false); setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x))); };
  const where = (i: RequestItem) => i.targetName ?? "";
  const shown = (i: RequestItem) => (i.label === i.docType || (i.field && i.label === REQ_FIELDS[i.field]) ? t[i.label] ?? i.label : i.label);
  const done = items.filter(itemDone).length; const all = done === items.length;
  const go = async (submit: boolean) => { setErr(""); setBusy(true); const x = await store(items, submit); setBusy(false); if (!x.ok) setErr(x.error ?? ""); return x.ok; };
  const save = async () => { if (await go(false)) setSaved(true); };
  const send = async () => { setTried(true); if (!all) return; if (await go(true)) setEditing(false); };
  return (
    <Frame lang={lang} setLang={setLang}>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{fill(t.hello, { ws })}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t.intro}</p>
      {st === "returned" && req.returnNote && <p role="status" className="mt-4 rounded-2xl bg-warning-soft px-4 py-4 text-sm font-medium text-warning">{fill(t.changes, { ws })} {req.returnNote}</p>}
      {req.message && <div className="mt-4 rounded-2xl border border-border bg-card p-4 text-sm"><p className="text-xs font-medium text-muted-foreground">{fill(t.msg, { name: req.from ?? ws })}</p><p className="mt-1">{req.message}</p></div>}
      <p className="mt-6 text-sm font-medium text-muted-foreground">{fill(t.progress, { n: done, t: items.length })}</p>
      <ul className="mt-2 space-y-4">
        {items.map((i) => (
          <li key={i.id}><Card className="p-6">
            <div className="flex items-start justify-between gap-4"><div className="min-w-0"><Chip>{i.kind === "document" ? t.document : t.answer}</Chip><h2 className="mt-2 font-semibold">{shown(i)}</h2>{where(i) && <p className="text-sm text-muted-foreground">{t.for} {where(i)}</p>}</div>
              {itemDone(i) && <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-success-soft text-success"><Check className="size-4" /></span>}</div>
            {!i.unavailable && (i.kind === "document" ? (
              <div className="mt-4 space-y-4">
                <FileDrop label={t.upload} accept=".pdf,image/*" hint={t.hint} text={{ drop: t.drop, replace: t.replace, remove: t.remove, file: t.file, image: t.image, tooLarge: t.tooLarge }} value={i.file} onChange={(v) => upd(i.id, { file: v, fileName: v ? `${i.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "document"}.${extOf(v)}` : undefined })} />
                <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
                  <Field label={t.issuer}>{(a) => <Input {...a} value={i.issuer ?? ""} onChange={(e) => upd(i.id, { issuer: e.target.value })} />}</Field>
                  <Field label={t.report}>{(a) => <Input {...a} value={i.reportNo ?? ""} onChange={(e) => upd(i.id, { reportNo: e.target.value })} />}</Field>
                </div>
                <div className="sm:w-1/2 sm:pr-2"><Field label={t.valid} hint={t.validHint}>{(a) => <Input {...a} type="date" value={i.validUntil ?? ""} onChange={(e) => upd(i.id, { validUntil: e.target.value })} />}</Field></div>
              </div>
            ) : (
              <div className="mt-4"><Field label={t.answerLabel}>{(a) => i.field === "composition" ? <Textarea {...a} value={i.answer ?? ""} onChange={(e) => upd(i.id, { answer: e.target.value })} /> : <Input {...a} value={i.answer ?? ""} onChange={(e) => upd(i.id, { answer: e.target.value })} />}</Field></div>
            ))}
            <div className="mt-4 border-t border-border pt-4"><Checkbox checked={!!i.unavailable} onChange={(v) => upd(i.id, { unavailable: v })} label={t.cant} />
              {i.unavailable && <div className="mt-4"><Field label={t.why}>{(a) => <Input {...a} value={i.unavailableNote ?? ""} onChange={(e) => upd(i.id, { unavailableNote: e.target.value })} />}</Field></div>}</div>
          </Card></li>
        ))}
      </ul>
      <div className="mt-6 space-y-4">
        {tried && !all && <p role="alert" className="text-sm font-medium text-destructive">{t.need}</p>}
        {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
        {saved && <p role="status" className="text-sm font-medium text-success">{t.saved}</p>}
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={save}>{t.save}</Button><Button disabled={busy} onClick={send}>{fill(t.submit, { ws })}</Button></div>
        <p className="pt-2 text-xs text-muted-foreground">{fill(t.privacy, { ws })}</p>
      </div>
    </Frame>
  );
}
