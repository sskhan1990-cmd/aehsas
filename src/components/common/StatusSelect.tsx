import { useData } from "@/lib/data";
import { StatusBadge } from "./StatusBadge";

/** Lets editors change a record's status inline. Everyone else sees the badge. */
export function StatusSelect({ table, id, value, options }: { table: string; id: string; value: string; options: string[] }) {
  const { canEdit, save } = useData();
  if (!canEdit) return <StatusBadge status={value} />;
  return (
    <select
      value={value}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => save(table, { status: e.target.value }, id)}
      className="rounded-md border border-border bg-background py-1 pl-2.5 pr-7 text-xs outline-none focus:border-ring"
    >
      {options.map((o) => <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>)}
    </select>
  );
}
