import type { ReactNode } from "react";
import { Armchair, Bed, Flower2, Gem, LampFloor, Package, Sofa, TreePine } from "lucide-react";
import { cn } from "@/components/ui/ui";

const S = (p: ReactNode) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="size-full">{p}</svg>;
const ICONS: Record<string, ReactNode> = {
  "Dining chair": S(<><path d="M8 3h8v9H8z" /><path d="M6 12h12v3H6z" /><path d="M7 15v6M17 15v6" /></>),
  Armchair: <Armchair className="size-full" strokeWidth={1.4} />,
  Sofa: <Sofa className="size-full" strokeWidth={1.4} />,
  Stool: S(<><ellipse cx="12" cy="7" rx="6" ry="2.2" /><path d="M7 9l-2 12M17 9l2 12M12 9.2V21M6.2 16h11.6" /></>),
  Bench: S(<><path d="M3 10h18v3H3z" /><path d="M5 13v7M19 13v7M3 16.5h18" /></>),
  Table: S(<><path d="M3 8h18v2.5H3z" /><path d="M5.5 10.5V20M18.5 10.5V20" /></>),
  Desk: S(<><path d="M3 7h18v2.5H3z" /><path d="M5 9.5V20M19 9.5V20M13 9.5h6v6h-6z" /></>),
  Bed: <Bed className="size-full" strokeWidth={1.4} />,
  Storage: S(<><rect x="4" y="3" width="16" height="18" rx="1.5" /><path d="M4 12h16M12 3v18M9.5 7.5v1M14.5 7.5v1M9.5 16v1M14.5 16v1" /></>),
  Lighting: <LampFloor className="size-full" strokeWidth={1.4} />,
  Outdoor: <TreePine className="size-full" strokeWidth={1.4} />,
  Rug: S(<><rect x="3" y="7" width="18" height="10" rx="1" /><path d="M3 10h18M3 14h18M5.5 7V5M9 7V5M12.5 7V5M16 7V5M19 7V5M5.5 17v2M9 17v2M12.5 17v2M16 17v2M19 17v2" /></>),
  Textile: S(<><path d="M5 4h14v16H5z" /><path d="M5 8h14M5 12h14M5 16h14M9 4v16M15 4v16" /></>),
  Decor: <Flower2 className="size-full" strokeWidth={1.4} />,
  Accessories: <Gem className="size-full" strokeWidth={1.4} />,
};
/** A quiet placeholder for a product with no photo: an icon of its category on a soft tile. */
export function ProductVisual({ category, className, iconClass }: { category?: string; className?: string; iconClass?: string }) {
  return <div className={cn("flex items-center justify-center bg-muted text-muted-foreground/60", className)} aria-hidden="true"><div className={cn("size-14", iconClass)}>{(category && ICONS[category]) ?? <Package className="size-full" strokeWidth={1.4} />}</div></div>;
}
