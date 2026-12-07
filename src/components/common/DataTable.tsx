import { ReactNode, useState } from "react";
import { Search, Plus } from "lucide-react";
import { Card, Empty } from "./Bits";
import { Button } from "../ui/button";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T extends { id: string }>({
  rows, columns, search, onCreate, createLabel, searchPlaceholder = "Search…", onRowClick, emptyTitle, emptyHint,
}: {
  rows: T[];
  columns: Column<T>[];
  /** Text to match the search box against, per row. */
  search: (row: T) => string;
  onCreate?: () => void;
  createLabel?: string;
  searchPlaceholder?: string;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyHint?: string;
}) {
  const [query, setQuery] = useState("");
  const filtered = rows.filter((r) => search(r).toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 w-full rounded-md border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-ring"
          />
        </div>
        {onCreate && createLabel && (
          <Button size="sm" className="gap-1.5" onClick={onCreate}>
            <Plus className="size-3.5" /> {createLabel}
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                {columns.map((c) => <th key={c.header} className={`px-5 py-3 font-medium ${c.className ?? ""}`}>{c.header}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className={`transition-colors hover:bg-secondary/40 ${onRowClick ? "cursor-pointer" : ""}`}
                >
                  {columns.map((c) => <td key={c.header} className={`px-5 py-3 align-middle ${c.className ?? ""}`}>{c.cell(row)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <Empty title={emptyTitle ?? "Nothing here yet."} hint={emptyHint} />}
        {rows.length > 0 && filtered.length === 0 && <Empty title={`No records match “${query}”.`} />}
      </Card>
    </div>
  );
}
