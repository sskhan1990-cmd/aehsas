import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { Toaster } from "sonner";
import { configured, supabase } from "@/lib/supabase";
import { DataProvider, useData } from "@/lib/data";
import { viewMeta, type ViewKey } from "@/nav";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { Login } from "@/components/screens/Login";
import { Onboarding } from "@/components/screens/Onboarding";
import { Dashboard } from "@/components/screens/Dashboard";
import { Products } from "@/components/screens/Products";
import { ComponentsScreen, MaterialsScreen, SuppliersScreen, BatchesScreen, ProcessesScreen } from "@/components/screens/EntityScreens";
import { ArtisansScreen } from "@/components/screens/Artisans";
import { Evidence } from "@/components/screens/Evidence";
import { Claims } from "@/components/screens/Claims";
import { Passports } from "@/components/screens/Passports";
import { Compliance } from "@/components/screens/Compliance";
import { Reports } from "@/components/screens/Reports";
import { Integrations } from "@/components/screens/Integrations";
import { Settings } from "@/components/screens/Settings";
import { PublicPassport } from "@/components/screens/PublicPassport";

function Shell() {
  const { org, loading } = useData();
  const [view, setView] = useState<ViewKey>("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [welcomed, setWelcomed] = useState(false);

  if (loading) return <div className="flex h-screen items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  if (!org || !welcomed && !localStorage.getItem(`aehsas.welcomed.${org.id}`)) {
    return <Onboarding onCreated={() => {}} onComplete={() => { if (org) localStorage.setItem(`aehsas.welcomed.${org.id}`, "1"); setWelcomed(true); }} />;
  }

  const screens: Record<ViewKey, JSX.Element> = {
    dashboard: <Dashboard onNavigate={setView} />, products: <Products onNavigate={setView} />, batches: <BatchesScreen onNavigate={setView} />, components: <ComponentsScreen />,
    materials: <MaterialsScreen />, suppliers: <SuppliersScreen />, evidence: <Evidence />, claims: <Claims />, artisans: <ArtisansScreen />,
    processes: <ProcessesScreen />, passports: <Passports />, compliance: <Compliance />, reports: <Reports />, integrations: <Integrations />, settings: <Settings />,
  };
  document.title = `${viewMeta[view].title} · AEhsas`;

  return (
    <div className="flex h-screen bg-background">
      <Sidebar active={view} onNavigate={setView} collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-y-auto px-8 py-8"><div className="mx-auto max-w-6xl">{screens[view]}</div></main>
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const publicMatch = window.location.pathname.match(/^\/p\/([0-9a-fA-F-]{36})$/);

  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (publicMatch) return <><PublicPassport publicId={publicMatch[1]} /><Toaster /></>;
  if (!configured) {
    return <div className="flex h-screen items-center justify-center px-6 text-center text-sm text-muted-foreground">AEhsas is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.</div>;
  }
  if (session === undefined) return <div className="flex h-screen items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  return (
    <>
      {session ? <DataProvider session={session}><Shell /></DataProvider> : <Login />}
      <Toaster position="bottom-right" />
    </>
  );
}
