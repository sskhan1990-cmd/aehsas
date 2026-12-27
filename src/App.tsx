import { ImportPage } from "@/screens/Import";
import { useEffect } from "react";
import { Toaster } from "sonner";
import { match, navigate, usePath } from "@/lib/router";
import { NAV, SETTINGS_ITEM } from "@/nav";
import { useMe } from "@/lib/store";
import { Shell } from "@/components/layout/Shell";
import { Login } from "@/screens/Login";
import { Forgot, MfaGate, ResetPassword, Welcome } from "@/screens/AuthScreens";
import { authEnabled } from "@/lib/supabase";
import { startAuth, useAuth } from "@/lib/auth";
import { Dashboard } from "@/screens/Dashboard";
import { ProductEditor, Products } from "@/screens/Products";
import { Factories, Materials } from "@/screens/Libraries";
import { Artisans } from "@/screens/Artisans";
import { ClaimsPage, EvidencePage } from "@/screens/Proof";
import { PassportDetail, Passports } from "@/screens/Passports";
import { Packs } from "@/screens/Packs";
import { Settings } from "@/screens/Settings";
import { PublicPassport } from "@/screens/PublicPassport";
import { SuppliersPage } from "@/screens/Suppliers";
import { RequestsPage } from "@/screens/Requests";
import { Supply } from "@/screens/Supply";
import { Admin, NotFound } from "@/screens/Admin";
import { Button, Empty } from "@/components/ui/ui";

function Routes({ path }: { path: string }) {
  const p = path.split("?")[0]; let m: Record<string, string> | null;
  if (p === "/") return <Dashboard />;
  if (p === "/products") return <Products />;
  if ((m = match(p, "/products/:id"))) return <ProductEditor key={m.id} id={m.id} />;
  if (p === "/import") return <ImportPage />;
  if (p === "/materials") return <Materials />;
  if (p === "/factories") return <Factories />;
  if (p === "/suppliers") return <SuppliersPage />;
  if (p === "/artisans") return <Artisans />;
  if (p === "/evidence") return <EvidencePage />;
  if (p === "/claims") return <ClaimsPage />;
  if (p === "/requests") return <RequestsPage />;
  if (p === "/passports") return <Passports />;
  if ((m = match(p, "/passports/:id/compare"))) return <PassportDetail key={m.id} id={m.id} search={p} compare />;
  if ((m = match(p, "/passports/:id"))) return <PassportDetail key={m.id} id={m.id} search={p} />;
  if (p === "/packs") return <Packs />;
  if (p === "/settings") return <Settings />;
  return <Empty page title="Page not found" body="This page does not exist." />;
}

export default function App() {
  const path = usePath(); const me = useMe(); const p = path.split("?")[0];
  const auth = useAuth();
  useEffect(() => { if (authEnabled) startAuth(); }, []);
  const AUTH_PATHS = ["/login", "/forgot"];
  const gated = authEnabled && auth.status !== "out" && auth.status !== "ready";
  const pub = match(p, "/p/:id"); const sup = match(p, "/supply/:token");
  const isAdminRoute = p.startsWith("/admin");
  useEffect(() => {
    if (pub || sup || gated) return;
    if (!me.user && !AUTH_PATHS.includes(p)) navigate("/login", true);
    else if (me.user && AUTH_PATHS.includes(p)) navigate(me.user.platformAdmin && !me.ws ? "/admin" : "/", true);
    else if (me.user?.platformAdmin && !me.ws && !isAdminRoute) navigate("/admin", true);
  }, [p, me.user?.id, me.ws?.id, gated]); // eslint-disable-line
  useEffect(() => { const seg = "/" + (path.split("?")[0].split("/")[1] ?? ""); const all = [...NAV.flatMap((g) => g.items), SETTINGS_ITEM]; const here = p === "/import" ? "Import" : all.find((i) => (i.path === "/" ? seg === "/" : i.path === seg))?.label;
    document.title = pub ? "Digital Product Passport" : sup ? "Supplier request" : isAdminRoute ? "Platform admin · AEhsas" : here ? `${here} · AEhsas` : "AEhsas"; }, [pub, sup, isAdminRoute, path]);
  let view;
  if (sup) view = <Supply token={sup.token} />;
  else if (pub) view = <PublicPassport id={pub.id} search={path.includes("?") ? "?" + path.split("?")[1] : ""} />;
  else if (authEnabled && auth.status === "loading") view = <div role="status" className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading</div>;
  else if (authEnabled && auth.status === "load-failed") view = <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center"><p className="font-semibold">Could not load your company</p><p className="text-sm text-muted-foreground">Check your connection and try again. Nothing is lost.</p><Button onClick={() => location.reload()}>Try again</Button></div>;
  else if (authEnabled && auth.status === "recovery") view = <ResetPassword />;
  else if (authEnabled && (auth.status === "mfa-enrol" || auth.status === "mfa-verify")) view = <MfaGate mode={auth.status} />;
  else if (authEnabled && auth.status === "no-company") view = <Welcome />;
  else if (!me.user) view = p === "/forgot" && authEnabled ? <Forgot /> : p === "/login" ? <Login /> : null;
  else if (isAdminRoute) view = <Admin />;
  else if (!me.ws) view = <NotFound />;
  else view = <Shell><Routes path={path} /></Shell>;
  return <>{view}<Toaster position="bottom-right" richColors closeButton duration={8000} /></>;
}
