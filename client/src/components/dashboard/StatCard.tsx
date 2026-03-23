import type { ReactNode } from "react";

type Props = {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "blue" | "green" | "amber";
  icon?: ReactNode;
  badgeText?: string;
};

function toneClasses(tone: Props["tone"]) {
  if (tone === "blue") {
    return "bg-blue-50 ring-blue-100 text-blue-700 dark:bg-blue-500/10 dark:ring-blue-500/20 dark:text-blue-200";
  }
  if (tone === "green") {
    return "bg-green-50 ring-green-100 text-green-700 dark:bg-emerald-500/10 dark:ring-emerald-500/20 dark:text-emerald-200";
  }
  if (tone === "amber") {
    return "bg-amber-50 ring-amber-100 text-amber-800 dark:bg-amber-500/10 dark:ring-amber-500/20 dark:text-amber-200";
  }
  return "bg-white ring-gray-100 text-gray-800 dark:bg-slate-800 dark:ring-white/10 dark:text-gray-200";
}

export default function StatCard({ label, value, hint, tone = "default", icon, badgeText }: Props) {
  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-5 transition hover:shadow-md dark:bg-slate-900 dark:ring-white/10">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</div>
          <div className="mt-2 text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-200">{value}</div>
          {hint && <div className="mt-1 text-sm text-gray-600 dark:text-gray-400">{hint}</div>}
        </div>

        <div className="flex items-center gap-2">
          <div className={"shrink-0 rounded-xl ring-1 px-3 py-1.5 text-xs font-extrabold " + toneClasses(tone)}>{badgeText || "Live"}</div>
          {icon ? (
            <div className="shrink-0 w-10 h-10 rounded-2xl bg-gray-50 ring-1 ring-gray-100 dark:bg-slate-800 dark:ring-white/10 flex items-center justify-center">
              {icon}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
