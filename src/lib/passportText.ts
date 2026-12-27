import { COUNTRIES } from "./countries";
/* Words on the public passport, in the reader's language. A native speaker should check each language before launch.
   What the maker wrote (stories, care, repair) is shown as they wrote it. */
export type Lang = "en" | "de" | "pt" | "it";
export const PASS_LANGS: { value: Lang; label: string }[] = [{ value: "en", label: "English" }, { value: "de", label: "Deutsch" }, { value: "pt", label: "Português" }, { value: "it", label: "Italiano" }];
const EN = {
  lang: "Language", dpp: "Digital Product Passport", declared: "Information from the manufacturer", people: "The people behind it", designedBy: "Designed by", madeBy: "Made by", years: "{n} years of experience", yearOne: "1 year of experience", yearsNote: "Experience is stated by {org}.", photo: "View photo", video: "Watch video",
  madeOf: "What it is made of", from: "From {c}", proof: "Claims with proof", proofNote: "The manufacturer holds a valid document for each of these. AEhsas does not check the documents.", docs: "Documents", validTo: "Valid to {d}", madeIn: "Where it is made", factoryHidden: "The manufacturer has chosen not to name the factory.",
  care: "How to look after it", repair: "How to repair it", apart: "Taking it apart", recycle: "When you no longer need it", details: "Technical details", facts: "Product details", code: "Product code", gtin: "Barcode number (GTIN)", date: "Date made", size: "Size", weight: "Weight", batch: "Batch", qty: "Number made", harmful: "Harmful substances", noHarmful: "The manufacturer declares none",
  version: "Version {n}, published {d}.", draft: "Draft of version {n}, not published.", copy: "Copy link", copied: "Link copied", old: "A newer version of this passport is available.", newest: "See the newest version", own: "Text written by the manufacturer is shown in their own words.",
  missing: "Passport not available", missingBody: "We could not find a passport with this number. Check the link or the QR code.", withdrawn: "This passport has been withdrawn", withdrawnBody: "The manufacturer has withdrawn this passport.", loading: "Loading", failed: "Could not load the passport", failedBody: "Check your connection and try again.", close: "Close",
  f_reclaimed: "Reclaimed or recycled wood", f_recycled: "{v}% recycled", f_self: "You can replace this yourself", f_tools: "You can replace this with common tools", f_pro: "Needs a specialist to replace", f_spare: "Spare parts available", f_svhcNo: "No listed harmful substances above the EU limit", f_svhcYes: "Contains {v}, which the EU asks manufacturers to declare", f_flameNo: "No flame retardant added", f_flameYes: "Treated with flame retardant", f_veg: "Vegetable tanned", f_coc: "Wood traced under {v}",
};
export type T = typeof EN;
const DE: T = {
  lang: "Sprache", dpp: "Digitaler Produktpass", declared: "Angaben des Herstellers", people: "Die Menschen dahinter", designedBy: "Entworfen von", madeBy: "Hergestellt von", years: "{n} Jahre Erfahrung", yearOne: "1 Jahr Erfahrung", yearsNote: "Angabe zur Erfahrung von {org}.", photo: "Foto ansehen", video: "Video ansehen",
  madeOf: "Woraus es besteht", from: "Aus {c}", proof: "Aussagen mit Nachweis", proofNote: "Dem Hersteller liegt für jede dieser Aussagen ein gültiges Dokument vor. AEhsas prüft die Dokumente nicht.", docs: "Dokumente", validTo: "Gültig bis {d}", madeIn: "Wo es hergestellt wird", factoryHidden: "Der Hersteller nennt den Namen des Werks nicht.",
  care: "So pflegen Sie es", repair: "So reparieren Sie es", apart: "Zerlegen", recycle: "Wenn Sie es nicht mehr brauchen", details: "Technische Details", facts: "Produktdaten", code: "Produktcode", gtin: "Barcode-Nummer (GTIN)", date: "Herstellungsdatum", size: "Maße", weight: "Gewicht", batch: "Charge", qty: "Stückzahl", harmful: "Schadstoffe", noHarmful: "Laut Hersteller keine",
  version: "Version {n}, veröffentlicht am {d}.", draft: "Entwurf der Version {n}, nicht veröffentlicht.", copy: "Link kopieren", copied: "Link kopiert", old: "Es gibt eine neuere Version dieses Passes.", newest: "Neueste Version ansehen", own: "Texte des Herstellers werden im Original angezeigt.",
  missing: "Pass nicht verfügbar", missingBody: "Zu dieser Nummer wurde kein Pass gefunden. Prüfen Sie den Link oder den QR-Code.", withdrawn: "Dieser Pass wurde zurückgezogen", withdrawnBody: "Der Hersteller hat diesen Pass zurückgezogen.", loading: "Wird geladen", failed: "Der Pass konnte nicht geladen werden", failedBody: "Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.", close: "Schließen",
  f_reclaimed: "Altholz oder recyceltes Holz", f_recycled: "{v}% recycelt", f_self: "Können Sie selbst austauschen", f_tools: "Mit üblichem Werkzeug austauschbar", f_pro: "Austausch nur durch Fachleute", f_spare: "Ersatzteile erhältlich", f_svhcNo: "Keine gelisteten Schadstoffe über dem EU-Grenzwert", f_svhcYes: "Enthält {v}. Hersteller müssen dies in der EU angeben", f_flameNo: "Kein Flammschutzmittel zugesetzt", f_flameYes: "Mit Flammschutzmittel behandelt", f_veg: "Pflanzlich gegerbt", f_coc: "Holz rückverfolgt nach {v}",
};
const PT: T = {
  lang: "Idioma", dpp: "Passaporte Digital do Produto", declared: "Informação do fabricante", people: "As pessoas por trás", designedBy: "Desenhado por", madeBy: "Feito por", years: "{n} anos de experiência", yearOne: "1 ano de experiência", yearsNote: "Experiência indicada por {org}.", photo: "Ver foto", video: "Ver vídeo",
  madeOf: "De que é feito", from: "De {c}", proof: "Afirmações com prova", proofNote: "O fabricante tem um documento válido para cada uma. A AEhsas não verifica os documentos.", docs: "Documentos", validTo: "Válido até {d}", madeIn: "Onde é feito", factoryHidden: "O fabricante optou por não indicar o nome da fábrica.",
  care: "Como cuidar", repair: "Como reparar", apart: "Como desmontar", recycle: "Quando já não precisar dele", details: "Detalhes técnicos", facts: "Dados do produto", code: "Código do produto", gtin: "Número do código de barras (GTIN)", date: "Data de fabrico", size: "Dimensões", weight: "Peso", batch: "Lote", qty: "Quantidade produzida", harmful: "Substâncias nocivas", noHarmful: "O fabricante declara que não contém",
  version: "Versão {n}, publicada em {d}.", draft: "Rascunho da versão {n}, não publicado.", copy: "Copiar ligação", copied: "Ligação copiada", old: "Existe uma versão mais recente deste passaporte.", newest: "Ver a versão mais recente", own: "Os textos do fabricante são mostrados no original.",
  missing: "Passaporte não disponível", missingBody: "Não encontrámos um passaporte com este número. Verifique a ligação ou o código QR.", withdrawn: "Este passaporte foi retirado", withdrawnBody: "O fabricante retirou este passaporte.", loading: "A carregar", failed: "Não foi possível carregar o passaporte", failedBody: "Verifique a sua ligação e tente novamente.", close: "Fechar",
  f_reclaimed: "Madeira recuperada ou reciclada", f_recycled: "{v}% reciclado", f_self: "Pode substituir sem ajuda", f_tools: "Pode substituir com ferramentas comuns", f_pro: "Precisa de um especialista para substituir", f_spare: "Peças de substituição disponíveis", f_svhcNo: "Sem substâncias nocivas listadas acima do limite da UE", f_svhcYes: "Contém {v}, que a UE exige declarar", f_flameNo: "Sem retardador de chama adicionado", f_flameYes: "Tratado com retardador de chama", f_veg: "Curtimento vegetal", f_coc: "Madeira rastreada segundo {v}",
};
const IT: T = {
  lang: "Lingua", dpp: "Passaporto Digitale del Prodotto", declared: "Informazioni del produttore", people: "Le persone dietro al prodotto", designedBy: "Progettato da", madeBy: "Realizzato da", years: "{n} anni di esperienza", yearOne: "1 anno di esperienza", yearsNote: "Esperienza dichiarata da {org}.", photo: "Guarda la foto", video: "Guarda il video",
  madeOf: "Di cosa è fatto", from: "Da {c}", proof: "Dichiarazioni con prova", proofNote: "Il produttore possiede un documento valido per ognuna. AEhsas non verifica i documenti.", docs: "Documenti", validTo: "Valido fino al {d}", madeIn: "Dove è prodotto", factoryHidden: "Il produttore ha scelto di non indicare il nome della fabbrica.",
  care: "Come prendersene cura", repair: "Come ripararlo", apart: "Come smontarlo", recycle: "Quando non serve più", details: "Dettagli tecnici", facts: "Dati del prodotto", code: "Codice prodotto", gtin: "Numero del codice a barre (GTIN)", date: "Data di produzione", size: "Dimensioni", weight: "Peso", batch: "Lotto", qty: "Quantità prodotta", harmful: "Sostanze nocive", noHarmful: "Il produttore dichiara che non ne contiene",
  version: "Versione {n}, pubblicata il {d}.", draft: "Bozza della versione {n}, non pubblicata.", copy: "Copia link", copied: "Link copiato", old: "È disponibile una versione più recente di questo passaporto.", newest: "Vedi la versione più recente", own: "I testi del produttore sono mostrati in originale.",
  missing: "Passaporto non disponibile", missingBody: "Nessun passaporto trovato con questo numero. Controlla il link o il codice QR.", withdrawn: "Questo passaporto è stato ritirato", withdrawnBody: "Il produttore ha ritirato questo passaporto.", loading: "Caricamento", failed: "Impossibile caricare il passaporto", failedBody: "Controlla la connessione e riprova.", close: "Chiudi",
  f_reclaimed: "Legno di recupero o riciclato", f_recycled: "{v}% riciclato", f_self: "Puoi sostituirlo da solo", f_tools: "Sostituibile con attrezzi comuni", f_pro: "Serve uno specialista per sostituirlo", f_spare: "Ricambi disponibili", f_svhcNo: "Nessuna sostanza nociva elencata oltre il limite UE", f_svhcYes: "Contiene {v}, che l'UE chiede di dichiarare", f_flameNo: "Nessun ritardante di fiamma aggiunto", f_flameYes: "Trattato con ritardante di fiamma", f_veg: "Concia vegetale", f_coc: "Legno tracciato secondo {v}",
};
export const TEXT: Record<Lang, T> = { en: EN, de: DE, pt: PT, it: IT };
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

const KEY = "aehsas.passport.lang";
/** The link can name a language. Otherwise the reader's last choice, then the languages set on their phone, then English. */
export function pickLang(param?: string | null): Lang {
  const ok = (l?: string | null): Lang | undefined => { const c = l?.slice(0, 2).toLowerCase(); return c && c in TEXT ? (c as Lang) : undefined; };
  let saved: string | null = null; try { saved = localStorage.getItem(KEY); } catch { /* ignore */ }
  return ok(param) ?? ok(saved) ?? (navigator.languages ?? [navigator.language]).map(ok).find(Boolean) ?? "en";
}
export const saveLang = (l: Lang) => { try { localStorage.setItem(KEY, l); } catch { /* ignore */ } };

let codes: Map<string, string> | null = null;
const ALIAS: Record<string, string> = { "United Kingdom": "GB", "United States": "US", Turkey: "TR", Türkiye: "TR", Czechia: "CZ", "Hong Kong": "HK", "South Korea": "KR", Vietnam: "VN", Myanmar: "MM" };
export function countryIn(name: string, lang: Lang): string {
  if (lang === "en" || !name) return name;
  try {
    if (!codes) { codes = new Map(Object.entries(ALIAS)); const en = new Intl.DisplayNames(["en"], { type: "region" }); const all = new Set(COUNTRIES); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b); const n = en.of(c); if (n && n !== c && all.has(n) && !codes.has(n)) codes.set(n, c); } }
    const c = codes.get(name); return c ? new Intl.DisplayNames([lang], { type: "region" }).of(c) ?? name : name;
  } catch { return name; }
}
export const dateIn = (d: string | undefined, lang: Lang) => (d ? new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : lang, { day: "numeric", month: "long", year: "numeric" }) : "");

/** Turns what a factory records into a sentence a shopper understands. Anything left over goes under Technical details. */
export function plainFacts(facts: { label: string; value: string }[] | undefined, t: T): { plain: string[]; rest: { label: string; value: string }[] } {
  const plain: string[] = []; const rest: { label: string; value: string }[] = []; const get = (l: string) => facts?.find((f) => f.label === l)?.value;
  for (const f of facts ?? []) {
    const v = f.value.trim(); let s: string | undefined;
    if (f.label === "Reclaimed or recycled timber") s = v === "Yes" ? t.f_reclaimed : "";
    else if (f.label === "Recycled content (%)") s = Number(v) > 0 ? fill(t.f_recycled, { v: v.replace("%", "") }) : "";
    else if (f.label === "Can the user replace it") s = v.startsWith("Yes, by") ? t.f_self : v.startsWith("Yes") ? t.f_tools : v.startsWith("Spec") ? t.f_pro : "";
    else if (f.label === "Spare part available") s = v === "Yes" ? t.f_spare : "";
    else if (f.label.startsWith("Candidate List SVHC")) s = v === "No" ? t.f_svhcNo : v === "Yes" ? fill(t.f_svhcYes, { v: get("Which substance") ?? "SVHC" }) : "";
    else if (f.label === "Which substance") s = "";
    else if (f.label === "Flame retardant") s = v === "None" ? t.f_flameNo : v === "Treated" ? t.f_flameYes : undefined;
    else if (f.label === "Tanning" && v === "Vegetable") s = t.f_veg;
    else if (f.label === "Chain of custody") s = v === "None" ? "" : fill(t.f_coc, { v });
    if (s) plain.push(s); else if (s === undefined) rest.push(f);
  }
  return { plain, rest };
}
