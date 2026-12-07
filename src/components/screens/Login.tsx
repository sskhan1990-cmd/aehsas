import { useState } from "react";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { Button } from "../ui/button";
import { supabase, allowSignup } from "@/lib/supabase";

const HERO = "https://images.unsplash.com/photo-1631396326646-c06a935ff3a6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1400";

export function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg({ ok: false, text: "Those details did not match. Check your email and password." });
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) setMsg({ ok: false, text: error.message });
      else if (!data.session) setMsg({ ok: true, text: "Check your email for a confirmation link, then sign in." });
    }
    setBusy(false);
  }

  async function forgot() {
    if (!email) return setMsg({ ok: false, text: "Enter your email first." });
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    setMsg({ ok: true, text: "If that email has an account, a reset link is on its way." });
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden p-12 lg:flex" style={{ backgroundImage: `url(${HERO})`, backgroundSize: "cover", backgroundPosition: "center" }}>
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/25" />
        <div className="relative flex items-center gap-2.5 text-white">
          <div className="flex size-8 items-center justify-center rounded-lg bg-white text-[#222222]"><ShieldCheck className="size-4.5" /></div>
          <span className="text-xl font-semibold tracking-tight">AEhsas</span>
        </div>
        <div className="relative max-w-md text-white">
          <h1 className="text-[2.5rem] font-bold leading-[1.08] tracking-tight">Trust, built into every product you make.</h1>
          <p className="mt-4 text-white/80">One governed record powering Digital Product Passports, substantiated claims, and consent-based attribution of the people who make your products.</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-10 flex items-center gap-2.5 lg:hidden">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><ShieldCheck className="size-4.5" /></div>
            <span className="text-xl font-semibold">AEhsas</span>
          </div>

          <h2 className="text-[1.75rem] font-bold tracking-tight">{mode === "in" ? "Welcome back" : "Create your account"}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{mode === "in" ? "Sign in to continue building your trust graph." : "Then set up your organisation."}</p>

          <form className="mt-8 flex flex-col gap-4" onSubmit={submit}>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">Work email</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required autoComplete="email" className="h-11 rounded-xl border border-border bg-input-background px-3.5 text-sm outline-none transition-colors focus:border-foreground" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="flex items-center justify-between font-medium">
                Password
                {mode === "in" && <button type="button" onClick={forgot} className="text-xs font-normal text-muted-foreground hover:text-foreground">Forgot?</button>}
              </span>
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required minLength={8} autoComplete={mode === "in" ? "current-password" : "new-password"} className="h-11 rounded-xl border border-border bg-input-background px-3.5 text-sm outline-none transition-colors focus:border-foreground" />
            </label>
            {msg && <p className={`text-sm ${msg.ok ? "text-[#008a05]" : "text-destructive"}`}>{msg.text}</p>}
            <Button type="submit" disabled={busy} className="mt-2 h-11 w-full gap-2 rounded-xl">
              {mode === "in" ? "Sign in" : "Create account"} <ArrowRight className="size-4" />
            </Button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" /></div>
          <Button variant="outline" disabled className="h-11 w-full rounded-xl">Continue with SSO (coming soon)</Button>

          {allowSignup ? (
            <p className="mt-8 text-center text-sm text-muted-foreground">
              {mode === "in" ? "New to AEhsas? " : "Already have an account? "}
              <button onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }} className="font-medium text-foreground underline-offset-4 hover:underline">
                {mode === "in" ? "Create an account" : "Sign in"}
              </button>
            </p>
          ) : (
            <p className="mt-8 text-center text-sm text-muted-foreground">AEhsas is invite-only while in private preview.</p>
          )}
        </div>
      </div>
    </div>
  );
}
