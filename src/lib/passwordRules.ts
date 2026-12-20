/**
 * Password rules, kept to what NIST SP 800-63B (rev 4) recommends.
 * Length matters most. We do not force capitals, numbers or symbols, because people
 * answer those rules with predictable passwords like "Password1!".
 * We do block passwords that are easy to guess.
 */
export const MIN_PASSWORD = 12;

export interface PasswordRule { id: "length" | "common" | "email"; label: string; met: boolean }

const COMMON_WORDS = [
  "password", "passw0rd", "qwerty", "qwertyuiop", "asdfgh", "asdfghjkl", "zxcvbn", "letmein", "welcome", "admin", "administrator",
  "iloveyou", "changeme", "aehsas", "abc", "monkey", "dragon", "football", "baseball", "sunshine", "princess", "master", "login", "secret", "furniture",
];

/** True when the password is just a well known word, a repeat, or a simple run of characters. */
function isCommon(pw: string): boolean {
  const lower = pw.toLowerCase();
  const letters = lower.replace(/[^a-z]/g, "");
  const unique = new Set(lower).size;
  if (unique <= 3) return true; // "aaaaaaaaaaaa", "121212121212"
  if (letters === "") return true; // digits and symbols only, for example "123456789012"
  for (const w of COMMON_WORDS) {
    if (letters === w) return true;
    if (w.length >= 3 && letters.length % w.length === 0 && w.repeat(letters.length / w.length) === letters) return true; // "passwordpassword1"
  }
  const runs = "abcdefghijklmnopqrstuvwxyz0123456789qwertyuiopasdfghjklzxcvbnm";
  const compact = lower.replace(/[^a-z0-9]/g, "");
  if (compact.length >= 8 && runs.includes(compact)) return true; // "abcdefghijkl", "qwertyuiopas"
  return false;
}

const emailName = (email: string) => email.split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "");

export function passwordRules(pw: string, email = ""): PasswordRule[] {
  const has = pw.length > 0;
  const name = emailName(email);
  return [
    { id: "length", label: `At least ${MIN_PASSWORD} characters`, met: pw.length >= MIN_PASSWORD },
    { id: "common", label: "Not a common password or a simple pattern", met: has && !isCommon(pw) },
    { id: "email", label: "Does not contain your email name", met: has && !(name.length >= 4 && pw.toLowerCase().replace(/[^a-z0-9]/g, "").includes(name)) },
  ];
}

/** Returns the first problem in plain words, or null when the password is fine. */
export function passwordProblem(pw: string, email = ""): string | null {
  const bad = passwordRules(pw, email).find((r) => !r.met);
  return bad ? "Choose a password that meets every requirement below." : null;
}
