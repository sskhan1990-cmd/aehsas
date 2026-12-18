import { ImportPage } from "@/screens/Import";
import { useEffect } from "react";
import { Toaster } from "sonner";
import { match, navigate, usePath } from "@/lib/router";
import { useMe } from "@/lib/store";
import { Shell } from "@/components/layout/Shell";
import { Login } from "@/screens/Login";
import { Dashboard } from "@/screens/Dashboard";
import { ProductEditor, Products } from "@/screens/Products";
import { Factories, Materials } from "@/screens/Libraries";
import { Artisans } from "@/screens/Artisans";
import { ClaimsPage, EvidencePage } from "@/screens/Proof";
import { PassportDetail, Passports } from "@/screens/Passports";
import { Packs } from "@/screens/Packs";
import { Settings } from "@/screens/Settings";
import { PublicPassport } from "@/screens/PublicPassport";
import { Admin, NotFound } from "@/screens/Admin";
import { Empty } from "@/components/ui/ui";

function Routes({ path }: { path: string }) {
  const p = path.split("?")[0]; let m: Record<string, string> | null;
  if (p === "/") return <Dashboard />;
  if (p === "/products") return <Products />;
  if ((m = match(p, "/products/:id"))) return <ProductEditor key={m.id} id={m.id} />;
  if (p === "/import") return <ImportPage />;
  if (p === "/materials") return <Materials />;
  if (p === "/factories") return <Factories />;
  if (p === "/artisans") return <Artisans />;
  if (p === "/evidence") return <EvidencePage />;
  if (p === "/claims") return <ClaimsPage />;
  if (p === "/passports") return <Passports />;
  if ((m = match(p, "/passports/:id/compare"))) return <PassportDetail key={m.id} id={m.id} search={p} compare />;
  if ((m = match(p, "/passports/:id"))) return <PassportDetail key={m.id} id={m.id} search={p} />;
  if (p === "/packs") return <Packs />;
  if (p === "/settings") return <Settings />;
  return <Empty title="Page not found" body="This page does not exist." />;
}

export default function App() {
  const path = usePath(); const me = useMe(); const p = path.split("?")[0];
  const pub = match(p, "/p/:id");
  const isAdminRoute = p.startsWith("/admin");
  useEffect(() => {
    if (pub) return;
    if (!me.user && p !== "/login") navigate("/login", true);
    else if (me.user && p === "/login") navigate(me.user.platformAdmin && !me.ws ? "/admin" : "/", true);
    else if (me.user?.platformAdmin && !me.ws && !isAdminRoute) navigate("/admin", true);
  }, [p, me.user?.id, me.ws?.id]); // eslint-disable-line
  useEffect(() => { document.title = pub ? "Digital Product Passport" : isAdminRoute ? "Platform admin · AEhsas" : "AEhsas"; }, [pub, isAdminRoute]);
  let view;
  if (pub) view = <PublicPassport id={pub.id} search={path.includes("?") ? "?" + path.split("?")[1] : ""} />;
  else if (!me.user) view = p === "/login" ? <Login /> : null;
  else if (isAdminRoute) view = <Admin />;
  else if (!me.ws) view = <NotFound />;
  else view = <Shell><Routes path={path} /></Shell>;
  return <>{view}<Toaster position="bottom-right" richColors closeButton /></>;
}
