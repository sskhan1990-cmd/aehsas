/**
 * Help chat, powered by Crisp (EU hosted). Nothing loads until the person agrees,
 * because the chat sets cookies. The website id is public (it is in every page that uses the chat). VITE_CRISP_WEBSITE_ID can override it.
 */
const ID = ((import.meta.env.VITE_CRISP_WEBSITE_ID as string | undefined)?.trim()) || "1352cf1c-298b-42e3-9b8c-dbd2eedf0b65";
const KEY = "aehsas.chatConsent";

type Crisp = unknown[][] & { push: (...a: unknown[]) => number };
declare global { interface Window { $crisp?: Crisp; CRISP_WEBSITE_ID?: string } }

export const chatAvailable = !!ID;
export function chatConsented() { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } }
export function rememberChatConsent() { try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ } }

let isOpen = false; const subs = new Set<(o: boolean) => void>();
function setOpen(o: boolean) { isOpen = o; subs.forEach((f) => f(o)); }
/** Lets the Help button hide itself while the chat window is open. */
export function onChatOpen(f: (o: boolean) => void) { subs.add(f); f(isOpen); return () => { subs.delete(f); }; }

let loading: Promise<void> | null = null;
function load(): Promise<void> {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    window.$crisp = [] as unknown as Crisp;
    window.CRISP_WEBSITE_ID = ID;
    // Keep Crisp's own bubble hidden. Our Help button in the top bar is the only way in.
    window.$crisp.push(["do", "chat:hide"]);
    window.$crisp.push(["on", "chat:opened", () => setOpen(true)]);
    window.$crisp.push(["on", "chat:closed", () => { setOpen(false); window.$crisp?.push(["do", "chat:hide"]); }]);
    const s = document.createElement("script");
    s.src = "https://client.crisp.chat/l.js"; s.async = true;
    s.onload = () => resolve(); s.onerror = () => { loading = null; reject(new Error("Chat could not load")); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Opens the chat. Passes the person's name, email and company so you know who is writing. */
export async function openChat(who: { name?: string; email?: string; company?: string }) {
  if (!ID) return;
  await load();
  const c = window.$crisp!;
  if (who.email) c.push(["set", "user:email", [who.email]]);
  if (who.name) c.push(["set", "user:nickname", [who.name]]);
  if (who.company) c.push(["set", "session:data", [[["company", who.company]]]]);
  c.push(["do", "chat:show"]);
  c.push(["do", "chat:open"]);
}
