import type { ReactNode } from "react";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

export default function EmptyState({
  icon,
  title,
  description,
  action,
  compact,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={classNames(
        "rounded-2xl ring-1 ring-gray-200 bg-gray-50/80",
        "dark:bg-slate-950/35 dark:ring-white/10",
        compact ? "p-5" : "p-7",
        className
      )}
    >
      <div className={classNames("flex gap-4", compact ? "items-start" : "items-center")}>
        <div
          className={classNames(
            "shrink-0 rounded-2xl ring-1",
            "bg-white text-gray-700 ring-gray-200",
            "dark:bg-slate-900 dark:text-gray-200 dark:ring-white/10",
            compact ? "w-11 h-11" : "w-12 h-12",
            "flex items-center justify-center"
          )}
        >
          {icon || (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 7v6l4 2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div
            className={classNames(
              "font-extrabold text-gray-900 dark:text-gray-200",
              compact ? "text-sm" : "text-base"
            )}
          >
            {title}
          </div>
          {description ? (
            <div
              className={classNames(
                "mt-1 text-gray-600 dark:text-gray-400 leading-relaxed",
                compact ? "text-xs" : "text-sm"
              )}
            >
              {description}
            </div>
          ) : null}
        </div>

        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}
