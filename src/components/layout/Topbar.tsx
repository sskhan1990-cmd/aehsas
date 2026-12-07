import { Search, Bell, LifeBuoy, ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Avatar, AvatarFallback } from "../ui/avatar";
import { Button } from "../ui/button";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";

export function Topbar() {
  const { org, orgs, setActiveOrg, session, role } = useData();
  const email = session.user.email ?? "";
  const initials = email.slice(0, 2).toUpperCase();

  return (
    <header className="flex h-16 items-center gap-4 border-b border-border bg-card/80 px-6 backdrop-blur">
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm transition-colors hover:bg-secondary">
          <span className="flex size-6 items-center justify-center rounded bg-primary font-serif text-xs text-primary-foreground">{org?.name[0]}</span>
          <span className="hidden font-medium sm:inline">{org?.name}</span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuLabel className="text-xs text-muted-foreground">Organisations</DropdownMenuLabel>
          {orgs.map((o) => (
            <DropdownMenuItem key={o.id} className="gap-2" onClick={() => setActiveOrg(o.id)}>
              <span className="flex size-6 items-center justify-center rounded bg-primary font-serif text-xs text-primary-foreground">{o.name[0]}</span>
              {o.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="relative hidden max-w-md flex-1 md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input disabled placeholder="Search is coming soon" className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground" />
      </div>

      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="icon" className="text-muted-foreground" title="Help"><LifeBuoy className="size-4.5" /></Button>
        <Button variant="ghost" size="icon" className="text-muted-foreground" title="Notifications"><Bell className="size-4.5" /></Button>
        <DropdownMenu>
          <DropdownMenuTrigger className="ml-1 flex items-center gap-2 rounded-full outline-none">
            <Avatar className="size-8"><AvatarFallback className="bg-accent text-accent-foreground text-xs">{initials}</AvatarFallback></Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>
              <div className="truncate">{email}</div>
              <div className="text-xs font-normal capitalize text-muted-foreground">{role}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => supabase.auth.signOut()}>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
