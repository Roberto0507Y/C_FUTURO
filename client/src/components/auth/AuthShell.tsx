import type { ReactNode } from "react";
import { Link } from "react-router-dom";

function LogoMark() {
  return (
    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 text-white flex items-center justify-center font-extrabold ring-1 ring-white/10 shadow-sm">
      CF
    </div>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
  backTo,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  backTo?: { to: string; label: string };
}) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      <div className="relative min-h-screen flex flex-col">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-40 -right-40 h-[520px] w-[520px] rounded-full bg-blue-600/10 blur-3xl dark:bg-blue-500/10" />
          <div className="absolute -bottom-48 -left-48 h-[520px] w-[520px] rounded-full bg-slate-900/15 blur-3xl dark:bg-slate-800/30" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(37,99,235,0.06),transparent_45%),radial-gradient(circle_at_70%_60%,rgba(15,23,42,0.08),transparent_50%)] dark:bg-[radial-gradient(circle_at_30%_20%,rgba(59,130,246,0.12),transparent_45%),radial-gradient(circle_at_70%_60%,rgba(148,163,184,0.08),transparent_50%)]" />
        </div>

        <div className="relative w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10 flex-1 flex flex-col">
          <div className="flex-1 flex items-center py-8 lg:py-10">
            <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-10 items-stretch">
              <div className="rounded-3xl bg-white/70 backdrop-blur shadow-sm ring-1 ring-gray-100 p-8 lg:p-10 dark:bg-slate-900/40 dark:ring-white/10">
                <Link to="/" className="inline-flex items-center gap-3">
                  <LogoMark />
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">C.FUTURO</div>
                    <div className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-gray-200">
                      Aprende hoy. Construye el futuro.
                    </div>
                  </div>
                </Link>

                <p className="mt-5 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                  Plataforma digital para aprender, enseñar y construir el futuro. Una experiencia rápida, clara y enfocada en el progreso.
                </p>

                <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {["Seguimiento por temas", "Actividades y entregas", "Material y anuncios", "Acceso desde cualquier lugar"].map((t) => (
                    <div
                      key={t}
                      className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-4 flex items-start gap-3 dark:bg-slate-950/40 dark:ring-white/10"
                    >
                      <div className="w-9 h-9 rounded-2xl bg-blue-600/10 text-blue-700 dark:bg-blue-500/10 dark:text-blue-200 ring-1 ring-blue-600/15 dark:ring-blue-500/20 flex items-center justify-center">
                        <CheckIcon className="w-5 h-5" />
                      </div>
                      <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200">{t}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 text-white p-6 shadow-sm ring-1 ring-white/10">
                  <div className="text-sm font-extrabold">C.FUTURO</div>
                  <div className="mt-1 text-xs text-white/85">Una plataforma intuitiva diseñada para estudiantes y docentes.</div>
                </div>
              </div>

              <div className="rounded-3xl bg-white shadow-xl ring-1 ring-gray-100 overflow-hidden dark:bg-slate-900 dark:ring-white/10">
                <div className="p-8 lg:p-10">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Seguridad</div>
                      <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-200">{title}</h1>
                      {subtitle && <p className="mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{subtitle}</p>}
                    </div>

                    {backTo && (
                      <Link
                        to={backTo.to}
                        className="shrink-0 inline-flex items-center justify-center rounded-xl px-3 py-2 text-sm font-extrabold text-gray-800 hover:bg-gray-50 ring-1 ring-gray-200 dark:text-gray-200 dark:hover:bg-slate-800 dark:ring-white/10"
                      >
                        {backTo.label}
                      </Link>
                    )}
                  </div>

                  <div className="mt-7">{children}</div>

                  {footer && <div className="mt-7 pt-6 border-t border-gray-100 dark:border-white/10">{footer}</div>}
                </div>
              </div>
            </div>
          </div>

          <div className="pb-6 text-center text-xs text-gray-500 dark:text-gray-400">© 2026 C.FUTURO</div>
        </div>
      </div>
    </div>
  );
}
