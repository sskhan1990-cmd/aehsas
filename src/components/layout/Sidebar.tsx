import { navGroups, ViewKey } from "../../nav";
import { ShieldCheck, ChevronsLeft } from "lucide-react";
import { useData } from "@/lib/data";
import { orgCompleteness } from "@/lib/derive";

export function Sidebar({ active, onNavigate, collapsed, onToggle }: { active: ViewKey; onNavigate: (v: ViewKey) => void; collapsed: boolean; onToggle: () => void }) {
  const data = useData();
  const parts = orgCompleteness(data);
  const progress = Math.round(parts.reduce((s, p) => s + p.value, 0) / parts.length);

  return (
    <aside className="flex h-full flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-200" style={{ width: collapsed ? 72 : 264 }}>
      <div className="flex h-16 items-center gap-2.5 px-5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
          <ShieldCheck className="size-4.5" />
        </div>
        {!collapsed && (
          <div className="leading-none">
            <div className="font-serif text-lg tracking-tight text-sidebar-accent-foreground">AEhsas</div>
            <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-sidebar-foreground/55">Product Trust</div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2">
        {navGroups.map((group) => (
          <div key={group.label} className="mb-5">
            {!collapsed && <div className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-sidebar-foreground/45">{group.label}</div>}
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = active === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => onNavigate(item.key)}
                    title={collapsed ? item.label : undefined}
                    className={`group flex items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"}`}
                  >
                    <Icon className={`size-4.5 shrink-0 ${isActive ? "text-sidebar-primary" : ""}`} />
                    {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                    {!collapsed && item.sample && <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Sample</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {!collapsed && (
        <div className="mx-3 mb-3 rounded-lg border border-sidebar-border bg-sidebar-accent/50 p-3.5">
          <div className="flex items-center justify-between text-xs text-sidebar-accent-foreground">
            <span>Graph completeness</span>
            <span className="font-mono">{progress}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sidebar-border">
            <div className="h-full rounded-full bg-sidebar-primary" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-sidebar-foreground/55">Complete materials & evidence to unlock more passports.</p>
        </div>
      )}

      <button onClick={onToggle} className="flex h-11 items-center gap-2 border-t border-sidebar-border px-5 text-xs text-sidebar-foreground/55 transition-colors hover:text-sidebar-accent-foreground">
        <ChevronsLeft className={`size-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
        {!collapsed && "Collapse"}
      </button>
    </aside>
  );
}
