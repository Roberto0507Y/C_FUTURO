type Props = {
  values: number[];
  strokeClassName?: string;
};

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export default function Sparkline({ values, strokeClassName = "stroke-blue-600" }: Props) {
  const w = 120;
  const h = 36;
  const pad = 4;

  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const span = max - min || 1;

  const pts = values.map((v, i) => {
    const x = pad + (i * (w - pad * 2)) / Math.max(1, values.length - 1);
    const y = pad + (1 - (v - min) / span) * (h - pad * 2);
    return { x, y };
  });

  const d = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${clamp(p.x, 0, w).toFixed(2)} ${clamp(p.y, 0, h).toFixed(2)}`)
    .join(" ");

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block">
      <path d={d} fill="none" className={`${strokeClassName} stroke-[2.5]`} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
