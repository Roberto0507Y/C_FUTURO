import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { getAuthToken, subscribeAuthToken } from "../services/http";

function SocialIcon({
  kind,
  className,
}: {
  kind: "x" | "facebook" | "instagram" | "youtube";
  className?: string;
}) {
  const cn = className || "w-5 h-5";

  if (kind === "x") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn} aria-hidden="true">
        <path
          d="M18.2 3H21l-6.1 7 7.1 11H16.7l-4.2-6.5L6.9 21H4l6.6-7.6L3.7 3H9.1l3.8 6 5.3-6Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  if (kind === "facebook") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn} aria-hidden="true">
        <path
          d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v3H7v3h3v6h3v-6h3l1-3h-4v-3c0-.6.4-1 1-1Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  if (kind === "instagram") {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={cn} aria-hidden="true">
        <path
          d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Z"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke="currentColor" strokeWidth="2" />
        <path d="M17.5 6.5h.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn} aria-hidden="true">
      <path d="M10 15V9l6 3-6 3Z" fill="currentColor" />
      <path
        d="M21 8.2s-.2-1.4-.8-2c-.8-.8-1.7-.8-2.1-.9C15.1 5 12 5 12 5h0s-3.1 0-6.1.3c-.4.1-1.3.1-2.1.9-.6.6-.8 2-.8 2S3 9.8 3 11.4v1.2c0 1.6.2 3.2.2 3.2s.2 1.4.8 2c.8.8 1.9.8 2.4.9 1.7.2 5.6.3 5.6.3s3.1 0 6.1-.3c.4-.1 1.3-.1 2.1-.9.6-.6.8-2 .8-2s.2-1.6.2-3.2v-1.2c0-1.6-.2-3.2-.2-3.2Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Footer() {
  const [token, setToken] = useState<string | null>(() => getAuthToken());
  useEffect(() => subscribeAuthToken(setToken), []);
  const signedIn = !!token;

  if (signedIn) {
    return (
      <footer className="border-t border-slate-200/70 bg-[#f4f7fc] dark:border-white/10 dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-8 py-6">
          <div className="text-sm font-semibold text-slate-700 dark:text-gray-300">© 2026 C.FUTURO</div>
          <div className="text-sm text-slate-600 dark:text-gray-400">All rights reserved.</div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="relative border-t border-slate-200/70 bg-[#f4f7fc] dark:border-white/10 dark:bg-slate-950">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-600/10 blur-3xl dark:bg-blue-500/10" />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-slate-900/10 blur-3xl dark:bg-white/5" />
      </div>

      <div className="relative max-w-7xl mx-auto px-8 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-14">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 text-white flex items-center justify-center font-extrabold ring-1 ring-white/10 shadow-sm">
                CF
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-gray-200">C.FUTURO</div>
                <div className="text-xs font-semibold text-slate-600 dark:text-gray-400">Aprende hoy. Construye el futuro.</div>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-gray-400">
              Cursos de fundamentos académicos para fortalecer matemáticas, lenguaje, lectura, escritura, ciencias e historia.
            </p>

            <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 shadow-sm dark:bg-slate-900/60 dark:text-gray-300 dark:ring-white/10">
              <span className="inline-block h-2 w-2 rounded-full bg-blue-600" />
              Plataforma educativa moderna
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold uppercase tracking-wide text-slate-900 dark:text-gray-200">Explorar</div>
            <div className="mt-4 space-y-3 text-sm">
              <Link className="block text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-gray-200" to="/courses">
                Cursos
              </Link>
              <Link className="block text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-gray-200" to="/courses">
                Áreas
              </Link>
              <Link className="block text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-gray-200" to="/about">
                Sobre nosotros
              </Link>
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold uppercase tracking-wide text-slate-900 dark:text-gray-200">Ayuda</div>
            <div className="mt-4 space-y-3 text-sm">
              <a className="block text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-gray-200" href="#">
                Centro de ayuda
              </a>
              <a className="block text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-gray-200" href="#">
                Contacto
              </a>
              <a className="block text-slate-600 hover:text-slate-900 dark:text-gray-400 dark:hover:text-gray-200" href="#">
                Soporte
              </a>
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold uppercase tracking-wide text-slate-900 dark:text-gray-200">Redes</div>
            <div className="mt-4 flex items-center gap-3">
              {(["facebook", "instagram", "youtube", "x"] as const).map((k) => (
                <a
                  key={k}
                  href="#"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-white text-slate-700 ring-1 ring-slate-200 shadow-sm hover:shadow-md hover:ring-blue-200 hover:text-blue-700 transition dark:bg-slate-900/70 dark:text-gray-200 dark:ring-white/10 dark:hover:ring-blue-500/30 dark:hover:text-blue-200"
                  aria-label={k}
                >
                  <SocialIcon kind={k} className="w-5 h-5" />
                </a>
              ))}
            </div>

            <div className="mt-5 rounded-2xl bg-white/70 ring-1 ring-slate-200 p-4 text-sm text-slate-600 shadow-sm dark:bg-slate-900/60 dark:ring-white/10 dark:text-gray-400">
              <div className="text-xs font-extrabold uppercase tracking-wide text-slate-900 dark:text-gray-200">Correo</div>
              <div className="mt-2 break-all">cfuturo.academia@gmail.com</div>
            </div>
          </div>
        </div>
        <div className="mt-12 pt-6 border-t border-slate-200/80 dark:border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="text-sm font-semibold text-slate-700 dark:text-gray-300">© 2026 C.FUTURO</div>
            <div className="text-xs text-slate-500 dark:text-gray-500">All rights reserved.</div>
          </div>
        </div>
      </div>
    </footer>
  );
}