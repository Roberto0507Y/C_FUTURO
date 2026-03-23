import type { ReactNode } from "react";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

export default function Card({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div className={classNames("rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 dark:bg-slate-900 dark:ring-white/10", padded && "p-6", className)}>
      {children}
    </div>
  );
}