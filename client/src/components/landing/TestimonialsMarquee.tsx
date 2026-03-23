import { useMemo } from "react";

export type TestimonialMarqueeItem = {
  name: string;
  course: string;
  text: string;
};

function initials(name: string) {
  const parts = String(name || "").trim().split(/\s+/g).filter(Boolean);
  return parts.map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "CF";
}

function Card({ item }: { item: TestimonialMarqueeItem }) {
  return (
    <div className="mx-3 w-[320px] shrink-0 rounded-2xl bg-white/90 p-5 shadow-[0_18px_60px_-48px_rgba(15,23,42,0.45)] ring-1 ring-gray-100/80 transition-all hover:-translate-y-0.5 hover:shadow-xl dark:bg-slate-900/70 dark:ring-white/10">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-2xl bg-blue-600/10 text-blue-700 ring-1 ring-blue-600/15 shadow-sm flex items-center justify-center font-extrabold dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
          {initials(item.name)}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200 truncate">{item.name}</div>
          <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 truncate">Curso: {item.course}</div>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-gray-700 dark:text-gray-300">{item.text}</p>

      <div className="mt-5 flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
        <span>Opinión verificada</span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-600/70" />
          C.FUTURO
        </span>
      </div>
    </div>
  );
}

export default function TestimonialsMarquee({
  items,
  durationSeconds = 26,
  className,
}: {
  items: TestimonialMarqueeItem[];
  durationSeconds?: number;
  className?: string;
}) {
  const rows = useMemo(() => {
    const safe = Array.isArray(items) ? items.filter(Boolean) : [];
    const top: TestimonialMarqueeItem[] = [];
    const bottom: TestimonialMarqueeItem[] = [];

    safe.forEach((it, idx) => {
      (idx % 2 === 0 ? top : bottom).push(it);
    });

    // Evita filas vacías si vienen pocos items.
    if (top.length === 0 && bottom.length > 0) top.push(...bottom);
    if (bottom.length === 0 && top.length > 0) bottom.push(...top);

    return { top, bottom };
  }, [items]);

  const style = `
@keyframes cfMarqueeScroll { 0% { transform: translateX(0%); } 100% { transform: translateX(-50%); } }
.cf-marquee-inner { animation: cfMarqueeScroll ${durationSeconds}s linear infinite; }
.cf-marquee-reverse { animation-direction: reverse; }
.cf-marquee:hover .cf-marquee-inner { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) { .cf-marquee-inner { animation: none !important; transform: none !important; } }
`;

  const renderRow = (rowItems: TestimonialMarqueeItem[], reverse?: boolean) => {
    const list = rowItems.length ? rowItems : items;
    return (
      <div className="cf-marquee relative w-full overflow-hidden">
        <div className="pointer-events-none absolute left-0 top-0 h-full w-24 z-10 bg-gradient-to-r from-gray-50 to-transparent dark:from-slate-950" />
        <div
          className={
            "cf-marquee-inner flex min-w-[200%] py-4 will-change-transform motion-reduce:transform-none " +
            (reverse ? "cf-marquee-reverse" : "")
          }
        >
          {[...list, ...list].map((item, idx) => (
            <Card key={`${item.name}-${item.course}-${idx}`} item={item} />
          ))}
        </div>
        <div className="pointer-events-none absolute right-0 top-0 h-full w-24 z-10 bg-gradient-to-l from-gray-50 to-transparent dark:from-slate-950" />
      </div>
    );
  };

  return (
    <div className={className || ""}>
      <style>{style}</style>

      {renderRow(rows.top, false)}
      <div className="-mt-2">{renderRow(rows.bottom, true)}</div>
    </div>
  );
}
