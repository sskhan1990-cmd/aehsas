import { PageHeader, Card, Meter } from "../common/Bits";
import { Button } from "../ui/button";
import { Download } from "lucide-react";
import { useData } from "@/lib/data";
import { fmtDate, orgCompleteness, productCompleteness, claimIsBacked } from "@/lib/derive";
import { downloadCsv } from "@/lib/csv";

export function Reports() {
  const data = useData();
  const { products, evidence, claims, suppliers, materials, audit, role } = data;
  const parts = orgCompleteness(data);
  const exports = [
    { name: "Products", file: "products.csv", rows: () => products.map((p) => ({ code: p.code, name: p.name, sector: p.sector, category: p.category, status: p.status, readiness_pct: productCompleteness(p, data) })) },
    { name: "Suppliers", file: "suppliers.csv", rows: () => suppliers.map((s) => ({ name: s.name, type: s.type, tier: s.tier, country: s.country, status: s.status })) },
    { name: "Materials", file: "materials.csv", rows: () => materials.map((m) => ({ name: m.name, type: m.type, standard: m.standard, origin: m.origin, status: m.status })) },
    { name: "Evidence", file: "evidence.csv", rows: () => evidence.map((e) => ({ file: e.file_name, type: e.type, status: e.status, expires_on: e.expires_on })) },
    { name: "Claims", file: "claims.csv", rows: () => claims.map((c) => ({ statement: c.statement, type: c.type, status: c.status, backed_by_evidence: claimIsBacked(c, data) })) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader index="5.3 · Operate" title="Reports" subtitle="Completeness, expiry and activity across your records." />
      <Card className="space-y-4 p-6">
        <h3 className="text-base">Completeness by record type</h3>
        {parts.map((p) => (
          <div key={p.name} className="grid grid-cols-[110px_1fr_48px] items-center gap-4 text-sm"><span>{p.name}</span><Meter value={p.value} /><span className="text-right font-mono text-xs">{p.value}%</span></div>
        ))}
      </Card>
      <Card className="p-6">
        <h3 className="mb-4 text-base">Export data (CSV)</h3>
        <div className="flex flex-wrap gap-2">
          {exports.map((x) => <Button key={x.name} variant="outline" size="sm" className="gap-1.5" onClick={() => downloadCsv(x.file, x.rows())}><Download className="size-3.5" /> {x.name}</Button>)}
        </div>
      </Card>
      <Card className="p-6">
        <h3 className="mb-4 text-base">Activity log</h3>
        {role !== "owner" && role !== "admin" ? (
          <p className="text-sm text-muted-foreground">The activity log is visible to owners and admins.</p>
        ) : audit.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity yet.</p>
        ) : (
          <div className="divide-y divide-border text-sm">
            {audit.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-4 py-2.5">
                <span><span className="font-mono text-xs text-muted-foreground">{a.action}</span> · {a.entity}</span>
                <span className="font-mono text-xs text-muted-foreground">{fmtDate(a.at)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
