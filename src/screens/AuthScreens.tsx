import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { navigate } from "@/lib/router";
import { Button, Checkbox, Field, Input, Select } from "@/components/ui/ui";
import { AuthLayout } from "@/screens/Login";
import { createCompany, forgotPassword, joinInvite, mfaFactorId, mfaStart, mfaVerify, setNewPassword, signUp, useAuth } from "@/lib/auth";
import { logout } from "@/lib/store";

const COUNTRIES = ["Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Czechia", "Denmark", "Estonia", "Finland", "France", "Germany", "Greece", "Hungary", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg", "Malta", "Netherlands", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden", "United Kingdom", "Other"];
const ROLE_WORD = { owner: "an Owner", editor: "an Editor", contributor: "a Contributor" } as const;

const Title = ({ title, body }: { title: string; body?: string }) => (
  <>
    <h1 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
    {body && <p className="mt-2 text-sm text-muted-foreground">{body}</p>}
  </>
);
const LinkBtn = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => <button type="button" className="font-medium text-primary hover:underline" onClick={onClick}>{children}</button>;

function PasswordField({ label = "Password", value, onChange, error, autoComplete = "new-password" }: { label?: string; value: string; onChange: (v: string) => void; error?: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-2">
      <Field label={label} hint={error ? undefined : "At least 10 characters."} error={error}>{(a) => <Input {...a} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />}</Field>
      <Checkbox checked={show} onChange={setShow} label="Show password" />
    </div>
  );
}

export function SignUp() {
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    const r = await signUp(name, email, pw); setBusy(false);
    if (r.error) setErr(r.error); else if (r.confirm) setSent(true); else navigate("/", true);
  };
  if (sent) return (
    <AuthLayout>
      <Title title="Check your email" body={`We sent a link to ${email.trim()}. Open it to confirm your address, then sign in.`} />
      <Button className="mt-8 w-full" onClick={() => navigate("/login")}>Back to sign in</Button>
    </AuthLayout>
  );
  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate>
        <Title title="Create your account" body="Start your free one month trial. No card needed." />
        <div className="mt-8 space-y-4">
          <Field label="Your name">{(a) => <Input {...a} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Work email">{(a) => <Input {...a} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />}</Field>
          <PasswordField value={pw} onChange={setPw} error={err} />
        </div>
        <Button type="submit" className="mt-6 w-full" disabled={busy || !name.trim() || !email || pw.length < 1}>{busy ? "Creating account" : "Create account"}</Button>
        <p className="mt-6 text-center text-sm text-muted-foreground">Already have an account? <LinkBtn onClick={() => navigate("/login")}>Sign in</LinkBtn></p>
      </form>
    </AuthLayout>
  );
}

export function Forgot() {
  const [email, setEmail] = useState(""); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); await forgotPassword(email); setBusy(false); setDone(true); };
  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate>
        <Title title="Reset your password" body="Enter your email and we will send you a link to choose a new one." />
        <div className="mt-8"><Field label="Email">{(a) => <Input {...a} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />}</Field></div>
        {done && <p role="status" className="mt-3 text-sm font-medium text-success">If that email has an account, a reset link is on its way.</p>}
        <Button type="submit" className="mt-6 w-full" disabled={busy || !email}>{busy ? "Sending" : "Send reset link"}</Button>
        <p className="mt-6 text-center text-sm text-muted-foreground"><LinkBtn onClick={() => navigate("/login")}>Back to sign in</LinkBtn></p>
      </form>
    </AuthLayout>
  );
}

export function ResetPassword() {
  const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); setErr(""); setBusy(true); const r = await setNewPassword(pw); setBusy(false); if (r) setErr(r); else navigate("/", true); };
  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate>
        <Title title="Choose a new password" />
        <div className="mt-8"><PasswordField label="New password" value={pw} onChange={setPw} error={err} /></div>
        <Button type="submit" className="mt-6 w-full" disabled={busy || !pw}>{busy ? "Saving" : "Save password"}</Button>
      </form>
    </AuthLayout>
  );
}

/** Shown once, to someone with an account but no company yet. */
export function Welcome() {
  const auth = useAuth();
  const [name, setName] = useState(auth.name === auth.email ? "" : auth.name);
  const [company, setCompany] = useState(""); const [country, setCountry] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [showCreate, setShowCreate] = useState(auth.invites.length === 0);
  const join = async (id: string) => { setErr(""); setBusy(true); const r = await joinInvite(id, name || auth.name); setBusy(false); if (r) setErr(r); else navigate("/", true); };
  const create = async (e: FormEvent) => { e.preventDefault(); setErr(""); setBusy(true); const r = await createCompany(company, country, name); setBusy(false); if (r) setErr(r); else navigate("/", true); };
  return (
    <AuthLayout>
      <Title title={auth.invites.length ? "You have been invited" : "Set up your company"} body={`Signed in as ${auth.email}.`} />
      <div className="mt-8 space-y-4">
        <Field label="Your name">{(a) => <Input {...a} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        {auth.invites.map((i) => (
          <div key={i.id} className="rounded-2xl border border-border p-4">
            <p className="text-sm">Join <strong>{i.workspaceName}</strong> as {ROLE_WORD[i.role]}.</p>
            <Button className="mt-3 w-full" disabled={busy || !name.trim()} onClick={() => join(i.id)}>Join {i.workspaceName}</Button>
          </div>
        ))}
        {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
        {!showCreate && <p className="text-center text-sm text-muted-foreground">Setting up your own company instead? <LinkBtn onClick={() => setShowCreate(true)}>Create a company</LinkBtn></p>}
      </div>
      {showCreate && (
        <form onSubmit={create} noValidate className="mt-6 space-y-4">
          <Field label="Company name">{(a) => <Input {...a} autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} />}</Field>
          <Field label="Country">{(a) => <Select {...a} value={country} onChange={(e) => setCountry(e.target.value)}><option value="">Choose a country</option>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
          <Button type="submit" className="w-full" disabled={busy || !company.trim() || !country || !name.trim()}>{busy ? "Creating" : "Create company"}</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground"><LinkBtn onClick={() => { logout(); navigate("/login"); }}>Sign out</LinkBtn></p>
    </AuthLayout>
  );
}

/** Platform admins cannot reach anything until two-step login is on and verified. */
export function MfaGate({ mode }: { mode: "mfa-enrol" | "mfa-verify" }) {
  const [factorId, setFactorId] = useState<string | null>(null); const [qr, setQr] = useState(""); const [secret, setSecret] = useState("");
  const [code, setCode] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      if (mode === "mfa-verify") { const id = await mfaFactorId(); if (live) setFactorId(id); return; }
      const r = await mfaStart();
      if (!live) return;
      if (typeof r === "string") setErr(r); else { setFactorId(r.factorId); setQr(r.qr); setSecret(r.secret); }
    })();
    return () => { live = false; };
  }, [mode]);
  const submit = async (e: FormEvent) => { e.preventDefault(); if (!factorId) return; setErr(""); setBusy(true); const r = await mfaVerify(factorId, code); setBusy(false); if (r) { setErr(r); setCode(""); } };
  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate>
        {mode === "mfa-enrol" ? (
          <>
            <Title title="Turn on two-step login" body="Platform admin accounts need an authenticator app. Scan this code with Google Authenticator, 1Password or similar." />
            {qr && <div className="mt-6 flex justify-center"><img src={qr} alt="QR code to add AEhsas to your authenticator app" className="size-44 rounded-xl border border-border bg-white p-2" /></div>}
            {secret && <p className="mt-3 text-center text-xs text-muted-foreground">Cannot scan? Enter this key instead: <code className="select-all font-mono text-foreground">{secret}</code></p>}
          </>
        ) : <Title title="Enter your code" body="Open your authenticator app and enter the 6 digit code for AEhsas." />}
        <div className="mt-6"><Field label="6 digit code" error={err}>{(a) => <Input {...a} inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />}</Field></div>
        <Button type="submit" className="mt-6 w-full" disabled={busy || !factorId || code.replace(/\s/g, "").length < 6}>{busy ? "Checking" : mode === "mfa-enrol" ? "Turn on and continue" : "Verify"}</Button>
        <p className="mt-6 text-center text-sm text-muted-foreground"><LinkBtn onClick={() => { logout(); navigate("/login"); }}>Sign out</LinkBtn></p>
      </form>
    </AuthLayout>
  );
}
