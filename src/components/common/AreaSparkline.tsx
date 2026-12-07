import { useState } from "react";

export function AreaSparkline({ data, height = 200, min = 40, max = 100 }: { data: { month: string; value: number }[]; height?: number; min?: number; max?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600, H = height, padX = 28, padTop = 16, padBottom = 28;
  const innerW = W - padX * 2, innerH = H - padTop - padBottom;
  const x = (i: number) => padX + (i / (data.length - 1)) * innerW;
  const y = (v: number) => padTop + innerH - ((v - min) / (max - min)) * innerH;
  const line = data.map((d, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(d.value)}`).join(" ");
  const area = `${line} L ${x(data.length - 1)} ${padTop + innerH} L ${x(0)} ${padTop + innerH} Z`;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: H }} preserveAspectRatio="none">
        <defs>
          <linearGradient id="spark-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#222222" stopOpacity={0.12} />
            <stop offset="100%" stopColor="#222222" stopOpacity={0} />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((g) => <line key={g} x1={padX} x2={W - padX} y1={padTop + innerH * g} y2={padTop + innerH * g} stroke="#ebebeb" strokeWidth={1} />)}
        <path d={area} fill="url(#spark-grad)" />
        <path d={line} fill="none" stroke="#222222" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, i) => (
          <g key={d.month}>
            {hover === i && <line x1={x(i)} x2={x(i)} y1={padTop} y2={padTop + innerH} stroke="#dddddd" strokeWidth={1} />}
            <circle cx={x(i)} cy={y(d.value)} r={hover === i ? 5 : 3.5} fill="#222222" stroke="#ffffff" strokeWidth={2} />
            <rect x={x(i) - innerW / (data.length - 1) / 2} y={0} width={innerW / (data.length - 1)} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize={12} fill="#717171">{d.month}</text>
          </g>
        ))}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs shadow-sm" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(data[hover].value) / H) * 100}%` }}>
          <span className="font-medium">{data[hover].value}%</span><span className="text-muted-foreground"> · {data[hover].month}</span>
        </div>
      )}
    </div>
  );
}
