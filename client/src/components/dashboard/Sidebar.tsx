import type { ReactNode } from "react";

export type SidebarItem = {
  id: string;
  label: string;
  icon: (props: { className?: string }) => ReactNode;
};

type Props = {
  items: SidebarItem[];
  activeId: string;
  onSelect: (id: string) => void;
  open: boolean;
  onClose: () => void;
  onLogout: () => void;
};

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

export default function Sidebar({ items, activeId, onSelect, open, onClose, onLogout }: Props) {
  return (
    <>
      <div
        className={classNames(
          "fixed inset-0 z-40 bg-black/30 transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={onClose}
      />

      <aside
        className={classNames(
          "z-50 lg:z-auto fixed lg:sticky top-0 lg:top-20 left-0 h-screen lg:h-[calc(100vh-5rem)] w-[280px]",
          "bg-white border border-gray-100 shadow-sm rounded-none lg:rounded-2xl",
          "dark:bg-slate-900 dark:border-white/10",
          "p-4 transition-transform lg:transition-none",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex h-full flex-col min-h-0">
          {/* Header */}
          <div className="flex items-center justify-between lg:hidden">
            <div className="text-sm font-extrabold text-gray-800 dark:text-gray-200">Menú</div>
            <button
              className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800"
              onClick={onClose}
              aria-label="Cerrar menu"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <div className="mt-2 rounded-2xl bg-gray-50 ring-1 ring-gray-100 p-3 dark:bg-slate-950/30 dark:ring-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 text-white flex items-center justify-center font-extrabold ring-1 ring-white/10 shadow-sm">
                CF
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200 truncate">C.FUTURO</div>
                <div className="text-xs text-gray-500 dark:text-gray-400 truncate">Panel</div>
              </div>
            </div>
          </div>

          {/* Main nav */}
          <nav className="mt-5 flex-1 min-h-0 space-y-1 overflow-auto pr-1">
            {items.map((it) => {
              const active = it.id === activeId;
              return (
                <button
                  key={it.id}
                  onClick={() => onSelect(it.id)}
                  className={classNames(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-extrabold transition",
                    active
                      ? "bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20"
                      : "text-gray-800 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-slate-800"
                  )}
                >
                  <span
                    className={classNames(
                      "shrink-0 w-9 h-9 rounded-xl flex items-center justify-center ring-1",
                      active
                        ? "bg-blue-600/10 text-blue-700 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20"
                        : "bg-gray-50 text-gray-600 ring-gray-100 dark:bg-slate-800 dark:text-gray-200 dark:ring-white/10"
                    )}
                  >
                    {it.icon({ className: "w-5 h-5" })}
                  </span>
                  <span className="truncate">{it.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom actions */}
          <div className="pt-4 mt-4 border-t border-gray-100 dark:border-white/10">
            <button
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-extrabold text-gray-800 hover:bg-gray-50 transition dark:text-gray-200 dark:hover:bg-slate-800"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-gray-500 dark:text-gray-400">
                <path d="M10 17l1 4h8l1-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M7 7h14v10H7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M7 12H3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M5 10l-2 2 2 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}