import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { CourseNavIcon } from "./icons";
import Avatar from "../ui/Avatar";
import ThemeToggle from "../ui/ThemeToggle";
import Footer from "../Footer";

export type CourseNavItem = {
  id: string;
  label: string;
  icon?: CourseNavIcon;
};

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function BellIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M15 17H9a4 4 0 0 1-4-4V11a7 7 0 0 1 14 0v2a4 4 0 0 1-4 4Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M10 17a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function MenuIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M4 6h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 12h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function CourseLayout({
  title,
  subtitle,
  items,
  activeId,
  onSelect,
  headerRight,
  user,
  onLogout,
  children,
}: {
  title: string;
  subtitle?: string;
  items: CourseNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  headerRight?: ReactNode;
  user?: { name: string; email?: string | null };
  onLogout?: () => void;
  children: ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const userName = user?.name || "Usuario";
  const userEmail = user?.email || "";

  const activeLabel = useMemo(() => items.find((x) => x.id === activeId)?.label || "", [items, activeId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    // Cuando cambiamos de seccion cerramos UI movil (en callback para evitar lint set-state-in-effect).
    const t = window.setTimeout(() => {
      setSidebarOpen(false);
      setMenuOpen(false);
    }, 0);
    return () => window.clearTimeout(t);
  }, [activeId]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      const el = menuRef.current;
      if (!el) return;
      if (e.target instanceof Node && !el.contains(e.target)) setMenuOpen(false);
    };
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [menuOpen]);

  const SidebarContent = (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-2 dark:bg-slate-900 dark:ring-white/10 flex flex-col h-[calc(100vh-7.5rem)]">
      <div className="px-3 py-3">
        <div className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500 dark:text-gray-400">Navegación</div>
        <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-200 truncate">{activeLabel || "Curso"}</div>
      </div>
      <div className="mt-1 flex-1 min-h-0 space-y-1 overflow-auto pr-1">
        {items.map((it) => {
          const active = it.id === activeId;
          const Icon = it.icon;
          return (
            <button
              key={it.id}
              onClick={() => onSelect(it.id)}
              className={classNames(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left font-extrabold transition",
                active
                  ? "bg-blue-600 text-white"
                  : "text-gray-800 hover:bg-gray-50 dark:text-gray-100 dark:hover:bg-slate-800"
              )}
            >
              {Icon ? (
                <span
                  className={classNames(
                    "w-9 h-9 rounded-xl flex items-center justify-center ring-1",
                    active
                      ? "bg-white/15 ring-white/10"
                      : "bg-gray-50 ring-gray-100 dark:bg-slate-800 dark:ring-white/10"
                  )}
                >
                  {Icon({ className: classNames("w-5 h-5", active ? "text-white" : "text-gray-700 dark:text-gray-200") })}
                </span>
              ) : (
                <span className={classNames("w-9 h-9 rounded-xl", active ? "bg-white/15" : "bg-gray-50 dark:bg-slate-800")} />
              )}
              <span className="min-w-0 truncate">{it.label}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 pt-3 border-t border-gray-100 dark:border-white/10 px-3 pb-2 space-y-2">
        {onLogout ? (
          <button
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-extrabold text-gray-800 hover:bg-gray-50 transition dark:text-gray-200 dark:hover:bg-slate-800"
            onClick={onLogout}
            type="button"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-gray-500 dark:text-gray-400">
              <path d="M10 17l1 4h8l1-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M7 7h14v10H7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M7 12H3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M5 10l-2 2 2 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Cerrar sesión
          </button>
        ) : null}
        <div className="text-xs text-gray-500 dark:text-gray-400">© 2026 C.FUTURO</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-gray-100 bg-white/90 backdrop-blur dark:border-white/10 dark:bg-slate-950/75">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                className="md:hidden p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800"
                onClick={() => setSidebarOpen(true)}
                aria-label="Abrir menu"
              >
                <MenuIcon className="w-5 h-5 text-gray-800 dark:text-gray-200" />
              </button>

              <div className="min-w-0">
                <div className="text-sm font-extrabold tracking-tight text-gray-900 dark:text-gray-200 truncate">{title}</div>
                {subtitle ? (
                  <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{subtitle}</div>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {headerRight}

              <ThemeToggle compact />

              <button
                className="p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800"
                aria-label="Notificaciones"
              >
                <BellIcon className="w-5 h-5 text-gray-800 dark:text-gray-200" />
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="Menú de usuario"
                >
                  <Avatar name={userName} size={34} />
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="hidden sm:block text-gray-600 dark:text-gray-300"
                  >
                    <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white shadow-lg ring-1 ring-black/5 overflow-hidden dark:bg-slate-900 dark:ring-white/10">
                    <div className="p-4 border-b border-gray-100 dark:border-white/10">
                      <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200 truncate">{userName}</div>
                      {userEmail ? (
                        <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 truncate">{userEmail}</div>
                      ) : null}
                    </div>
                    <div className="p-2">
                      <button
                        className="w-full text-left px-3 py-2 rounded-xl text-sm font-extrabold text-gray-800 hover:bg-gray-50 dark:text-gray-100 dark:hover:bg-slate-800"
                        onClick={() => setMenuOpen(false)}
                      >
                        Perfil
                      </button>
                      <button
                        className="w-full text-left px-3 py-2 rounded-xl text-sm font-extrabold text-gray-800 hover:bg-gray-50 dark:text-gray-100 dark:hover:bg-slate-800"
                        onClick={() => setMenuOpen(false)}
                      >
                        Configuración
                      </button>
                      <div className="h-px bg-gray-100 dark:bg-white/10 my-2" />
                      <button
                        className="w-full text-left px-3 py-2 rounded-xl text-sm font-extrabold text-red-700 hover:bg-red-50 dark:hover:bg-red-500/10"
                        onClick={() => {
                          setMenuOpen(false);
                          if (onLogout) onLogout();
                        }}
                      >
                        Cerrar sesión
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile overlay */}
      <div
        className={classNames(
          "fixed inset-0 z-40 bg-black/40 transition-opacity md:hidden",
          sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Mobile drawer */}
      <aside
        className={classNames(
          "fixed left-0 top-0 bottom-0 z-50 w-[86vw] max-w-sm md:hidden",
          "bg-gray-50 dark:bg-slate-950 p-4",
          "transition-transform",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200">Menu</div>
          <button
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800"
            onClick={() => setSidebarOpen(false)}
            aria-label="Cerrar menu"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-gray-800 dark:text-gray-200">
              <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {SidebarContent}
      </aside>
      <div className="flex w-full">
        <aside className="hidden md:block w-72 shrink-0 py-6 pl-2 sm:pl-3 lg:pl-4 pr-4">
          <div className="sticky top-24">{SidebarContent}</div>
        </aside>
        <main className="flex-1 min-w-0 py-6 px-4 sm:px-6 lg:px-8 xl:px-10 space-y-6">{children}</main>
      </div>

      <Footer />
    </div>
  );
}
