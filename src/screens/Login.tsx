import { useState } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";
import { DEMO_PASSWORD, login } from "@/lib/store";
import { navigate } from "@/lib/router";
import { Button, Field, Input } from "@/components/ui/ui";
import { Logo } from "@/components/layout/Shell";

export function Login() {
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [info, setInfo] = useState("");
  const go = (e: string, p: string) => { const r = login(e, p); if (r) setErr(r); else navigate("/", true); };
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-navy-deep via-navy to-primary p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 size-[420px] rounded-full bg-cyan/25 blur-3xl" /><div className="absolute -bottom-32 left-10 size-[460px] rounded-full bg-primary/50 blur-3xl" />
        <div className="relative"><Logo light /></div>
        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur"><Sparkles className="size-3.5" />Digital Product Passports</span>
          <h1 className="mt-5 text-[44px] font-extrabold leading-[1.05] tracking-tight">Care for every product you make.</h1>
          <p className="mt-4 text-lg text-white/80">One calm place for your factories, materials, evidence and passports. Publish with a QR code in minutes, stay ready for ESPR.</p>
        </div>
        <p className="relative text-sm text-white/60">Declared by manufacturers. AEhsas does not verify data.</p>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <form className="w-full max-w-sm" onSubmit={(e) => { e.preventDefault(); setErr(""); go(email, pw); }} noValidate>
          <div className="mb-10 lg:hidden"><Logo /></div>
          <h2 className="text-3xl font-extrabold tracking-tight">Welcome back</h2>
          <p className="mt-2 text-sm text-muted-foreground">Sign in with your email and password.</p>
          <div className="mt-8 space-y-4">
            <Field label="Email">{(a) => <Input {...a} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />}</Field>
            <Field label="Password" error={err}>{(a) => <Input {...a} type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
          </div>
          {info && <p className="mt-3 text-sm font-semibold text-success">{info}</p>}
          <Button type="submit" size="lg" className="mt-6 w-full">Sign in</Button>
          <button type="button" className="mt-4 w-full text-center text-sm font-semibold text-primary hover:underline" onClick={() => setInfo(email ? "If that email has an account, a reset link is on its way." : "Enter your email first.")}>Forgot password</button>
          <div className="mt-10 rounded-2xl border border-dashed border-primary/40 bg-primary-soft/50 p-4">
            <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary"><ShieldCheck className="size-4" />Demo mode</p>
            <p className="mt-1 text-xs text-muted-foreground">Data stays in this browser. Pick an account (password {DEMO_PASSWORD}).</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[["Owner", "sofia@oakandember.pt"], ["Editor", "lena@oakandember.pt"], ["Viewer", "tomas@oakandember.pt"], ["Platform admin", "shahmir@aehsas.io"]].map(([l, e]) => (
                <button type="button" key={e} onClick={() => go(e, DEMO_PASSWORD)} className="rounded-full bg-white px-3 py-1.5 text-xs font-bold shadow-sm hover:bg-primary hover:text-white">{l}</button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
