import { useState } from "react";
import { login } from "@/lib/store";
import { navigate } from "@/lib/router";
import { Button, Field, Input } from "@/components/ui/ui";
import { Logo } from "@/components/layout/Shell";
import { ProductVisual } from "@/components/ProductVisual";

export function Login() {
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [info, setInfo] = useState(""); const [busy, setBusy] = useState(false);
  const go = async (e: string, p: string) => { setBusy(true); const r = await login(e, p); setBusy(false); if (r) setErr(r); else navigate("/", true); };
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-[#171717] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 content-center gap-16 px-16 text-white/[0.06]" aria-hidden="true">
          {["Armchair", "Table", "Lighting", "Sofa", "Storage", "Bed"].map((c) => <div key={c} className="aspect-square"><ProductVisual category={c} className="size-full bg-transparent text-white/[0.07]" iconClass="size-full" /></div>)}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />
        <div className="relative"><Logo light /></div>
        <div className="relative max-w-lg">
          <h1 className="text-[44px] font-semibold leading-[1.05] tracking-[-0.035em]">Trust, built into every product you make.</h1>
          <p className="mt-4 text-[17px] text-white/70">One calm place for your factories, materials, evidence and Digital Product Passports. Publish with a QR code in minutes, stay ready for ESPR.</p>
          <p className="mt-10 text-sm text-white/50">Declared by manufacturers. AEhsas does not verify data.</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <form className="w-full max-w-sm" onSubmit={(e) => { e.preventDefault(); setErr(""); go(email, pw); }} noValidate>
          <div className="mb-10 lg:hidden"><Logo /></div>
          <h2 className="text-[32px] font-semibold tracking-[-0.035em]">Welcome back</h2>
          <p className="mt-2 text-sm text-muted-foreground">Sign in to continue building your passports.</p>
          <div className="mt-8 space-y-4">
            <Field label="Email or username">{(a) => <Input {...a} type="text" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />}</Field>
            <Field label="Password" error={err}>{(a) => <Input {...a} type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
          </div>
          {info && <p className="mt-3 text-sm font-semibold text-success">{info}</p>}
          <Button type="submit" size="lg" className="mt-6 w-full" disabled={busy || !email || !pw}>{busy ? "Signing in" : "Sign in"}</Button>
          <button type="button" className="mt-4 w-full text-center text-sm font-semibold text-primary hover:underline" onClick={() => setInfo(email ? "If that email has an account, a reset link is on its way." : "Enter your email first.")}>Forgot password</button>
        </form>
      </div>
    </div>
  );
}
