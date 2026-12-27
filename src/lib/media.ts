/** Where a file lives. The app holds one string per file:
    data:...        chosen but not uploaded yet (and always in the offline demo)
    https://...     a public photo or video, shown on passports
    private:path    a private document, opened through a link that lasts one minute */
const BASE = `${(import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? ""}/storage/v1/object/public/public-media/`;
export const mediaUrl = (ref?: string | null) => (!ref ? undefined : /^(data:|https?:)/.test(ref) ? ref : BASE + ref.split("/").map(encodeURIComponent).join("/"));
/** The stored path of a public file, or the value unchanged. */
export const mediaRef = (src?: string) => (src?.startsWith(BASE) && BASE.startsWith("http") ? src.slice(BASE.length).split("/").map(decodeURIComponent).join("/") : src);
export const isPrivate = (v?: string) => !!v?.startsWith("private:");
export const nameFromPath = (v?: string) => (v ? v.slice(v.lastIndexOf("/") + 1) : "");
/** Where a QR code points. Always the permanent passport address on the live site, so a printed label keeps working. */
export const publicBase = () => (typeof location === "undefined" ? "" : location.hostname.endsWith("aehsas.io") ? "https://passport.aehsas.io" : location.origin);
