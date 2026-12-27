import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { keepSignedIn, rememberedEmail, setRemember } from "@/lib/remember";
import { login } from "@/lib/store";
import { authEnabled } from "@/lib/supabase";
import { signIn, useAuth } from "@/lib/auth";
import { navigate } from "@/lib/router";
import { Button, Checkbox, Field, Input } from "@/components/ui/ui";
import { Logo } from "@/components/layout/Shell";
import { ProductVisual } from "@/components/ProductVisual";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside aria-label="About AEhsas" className="relative hidden overflow-hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 content-center gap-16 px-16 text-white/[0.06]" aria-hidden="true">
          {["Armchair", "Table", "Lighting", "Sofa", "Storage", "Bed"].map((c) => <div key={c} className="aspect-square"><ProductVisual category={c} className="size-full bg-transparent text-white/[0.07]" iconClass="size-full" /></div>)}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />
        <div className="relative"><Logo light /></div>
        <div className="relative max-w-lg">
          <p className="text-4xl font-semibold leading-12 tracking-[-0.035em]">Care for every product you make.</p>
          <p className="mt-4 text-base text-white/70">One calm place for your factories, materials, evidence and passports. Publish with a QR code in minutes, stay ready for ESPR.</p>
          <p className="mt-10 text-sm text-white/50">Declared by manufacturers. AEhsas does not verify data.</p>
        </div>
      </aside>
      <div className="flex items-center justify-center px-6 py-12"><main id="main" className="w-full max-w-sm">
        <div className="mb-10 lg:hidden"><Logo /></div>
        {children}
      </main></div>
    </div>
  );
}

export function Login() {
  const auth = useAuth();
  const [email, setEmail] = useState(rememberedEmail); const [keep, setKeep] = useState(keepSignedIn); const [show, setShow] = useState(false); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [info, setInfo] = useState(""); const [busy, setBusy] = useState(false);
  const go = async (e: string, p: string) => {
    setBusy(true);
    setRemember(keep, e);
    const r = authEnabled ? await signIn(e, p) : await login(e, p);
    setBusy(false);
    if (r) setErr(r); else navigate("/", true);
  };
  return (
    <AuthLayout>
      <form onSubmit={(e) => { e.preventDefault(); setErr(""); go(email, pw); }} noValidate>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Welcome back</h1>
        <p className="mt-2 text-sm text-muted-foreground">Sign in with your email and password.</p>
        {auth.blocked && <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-2 text-sm font-medium text-destructive">{auth.blocked}</p>}
        <div className="mt-8 space-y-4">
          <Field label={authEnabled ? "Email" : "Email or username"}>{(a) => <Input {...a} name="email" type={authEnabled ? "email" : "text"} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />}</Field>
          <Field label="Password" error={err}>{(a) => <div className="relative"><Input {...a} name="password" className="pr-12" type={show ? "text" : "password"} autoComplete="current-password" autoFocus={!!rememberedEmail()} value={pw} onChange={(e) => setPw(e.target.value)} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div>}</Field>
          <Checkbox checked={keep} onChange={setKeep} label={<span>Keep me signed in<span className="block text-xs font-normal text-muted-foreground">Turn this off on a shared computer.</span></span>} />
        </div>
        {info && <p role="status" className="mt-4 text-sm font-medium text-success">{info}</p>}
        <Button type="submit" className="mt-6 w-full" disabled={busy || !email || !pw}>{busy ? "Signing in" : "Sign in"}</Button>
        {authEnabled
          ? <button type="button" className="mt-4 w-full text-center text-sm font-medium text-primary hover:underline" onClick={() => navigate("/forgot")}>Forgot password</button>
          : <button type="button" className="mt-4 w-full text-center text-sm font-medium text-primary hover:underline" onClick={() => setInfo(email ? "If that email has an account, a reset link is on its way." : "Enter your email first.")}>Forgot password</button>}
      </form>
    </AuthLayout>
  );
}
