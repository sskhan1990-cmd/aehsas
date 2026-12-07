const map: Record<string, { label: string; cls: string }> = {
  verified: { label: "Verified", cls: "bg-[#008a05]/8 text-[#008a05]" },
  active: { label: "Active", cls: "bg-[#008a05]/8 text-[#008a05]" },
  published: { label: "Published", cls: "bg-[#222222] text-white" },
  pending: { label: "Pending", cls: "bg-[#b25e09]/8 text-[#b25e09]" },
  review: { label: "In review", cls: "bg-[#b25e09]/8 text-[#b25e09]" },
  draft: { label: "Draft", cls: "bg-secondary text-muted-foreground" },
  expired: { label: "Expired", cls: "bg-[#c13515]/8 text-[#c13515]" },
  missing: { label: "Missing", cls: "bg-[#c13515]/8 text-[#c13515]" },
  granted: { label: "Consent granted", cls: "bg-[#008a05]/8 text-[#008a05]" },
  withdrawn: { label: "Consent withdrawn", cls: "bg-[#c13515]/8 text-[#c13515]" },
  none: { label: "No consent", cls: "bg-[#b25e09]/8 text-[#b25e09]" },
  declined: { label: "Declined", cls: "bg-[#c13515]/8 text-[#c13515]" },
  connected: { label: "Connected", cls: "bg-[#008a05]/8 text-[#008a05]" },
  available: { label: "Available", cls: "bg-secondary text-muted-foreground" },
  soon: { label: "Coming soon", cls: "bg-secondary text-muted-foreground" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = map[status] ?? { label: status, cls: "bg-secondary text-muted-foreground" };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${s.cls}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {s.label}
    </span>
  );
}
