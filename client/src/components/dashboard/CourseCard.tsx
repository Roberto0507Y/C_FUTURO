import type { ReactNode } from "react";

type Props = {
  title: string;
  teacherName?: string;
  priceLabel?: string;
  thumbnailUrl?: string | null;
  locked?: boolean;
  lockedMessage?: string;
  action?: ReactNode;
};

function LockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-gray-900 dark:text-gray-200">
      <path d="M7 10V8a5 5 0 0 1 10 0v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CourseCard({
  title,
  teacherName,
  priceLabel,
  thumbnailUrl,
  locked,
  lockedMessage,
  action,
}: Props) {
  return (
    <div
      className={
        "group relative rounded-xl overflow-hidden transition-all " +
        "bg-white shadow-sm ring-1 ring-gray-100 hover:shadow-md hover:-translate-y-0.5 hover:scale-105 " +
        "dark:bg-slate-800/60 dark:ring-white/10"
      }
    >
      <div className="aspect-[16/9] bg-gray-100 dark:bg-slate-800">
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-blue-600/15 via-slate-100 to-white dark:from-blue-500/20 dark:via-slate-900 dark:to-slate-800" />
        )}
      </div>

      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight text-gray-900 dark:text-gray-200 line-clamp-2">{title}</div>
            {teacherName && <div className="mt-1 text-sm text-gray-600 dark:text-gray-400 truncate">{teacherName}</div>}
          </div>
          {priceLabel && <div className="shrink-0 text-sm font-extrabold text-gray-900 dark:text-gray-200">{priceLabel}</div>}
        </div>

        <div className="mt-4">{action}</div>
      </div>

      {locked && (
        <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] dark:bg-slate-950/55">
          <div className="absolute inset-x-4 bottom-4 rounded-xl bg-white shadow-md ring-1 ring-gray-100 p-4 dark:bg-slate-900 dark:ring-white/10">
            <div className="flex items-start gap-3">
              <div className="mt-0.5">
                <LockIcon />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200">Curso bloqueado</div>
                <div className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                  {lockedMessage || "Este curso se desbloquea despues de confirmar el pago."}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
