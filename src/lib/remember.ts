/** "Keep me signed in". The app never stores a password. It only decides how long a sign-in lasts:
    on (default) until you sign out, off until the browser is closed. Imported before the session is read. */
const KEEP = "aehsas.keep", EMAIL = "aehsas.email", ALIVE = "aehsas_alive";
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };

export const keepSignedIn = () => read(KEEP) !== "0";
export const rememberedEmail = () => read(EMAIL) ?? "";

/** Call just before signing in. A session cookie disappears when the browser closes, and is shared by its tabs. */
export function setRemember(keep: boolean, email: string) {
  try {
    localStorage.setItem(KEEP, keep ? "1" : "0");
    if (keep) localStorage.setItem(EMAIL, email.trim()); else localStorage.removeItem(EMAIL);
    document.cookie = `${ALIVE}=1; path=/; SameSite=Lax`;
  } catch { /* storage blocked: the browser decides */ }
}

/** The browser was closed since a sign-in that should not outlive it: forget that session. */
function expire() {
  try {
    if (keepSignedIn() || document.cookie.split("; ").includes(`${ALIVE}=1`)) return;
    for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token/.test(k)) localStorage.removeItem(k);
    localStorage.removeItem("aehsas.v10.session"); localStorage.removeItem("aehsas.real.session");
  } catch { /* ignore */ }
}
if (typeof window !== "undefined") expire();
