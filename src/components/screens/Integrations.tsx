import { PageHeader, Card, SampleNotice } from "../common/Bits";
import { StatusBadge } from "../common/StatusBadge";
import { Plug } from "lucide-react";
import { integrations } from "@/lib/sample";

export function Integrations() {
  return (
    <div className="space-y-6">
      <PageHeader index="5.4 · Operate" title="Integrations" subtitle="Connect ERP, PLM and PIM systems into the graph." />
      <SampleNotice>Integrations are planned. Nothing here is connected yet.</SampleNotice>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {integrations.map((i) => (
          <Card key={i.id} className="flex items-start gap-3 p-5">
            <div className="flex size-10 items-center justify-center rounded-md bg-secondary"><Plug className="size-5 text-muted-foreground" /></div>
            <div className="flex-1"><div className="text-sm">{i.name}</div><p className="mt-1 text-xs text-muted-foreground">{i.desc}</p></div>
            <StatusBadge status="soon" />
          </Card>
        ))}
      </div>
    </div>
  );
}
