import { useState } from "react";
import { Link } from "react-router-dom";

import AuthShell from "../components/auth/AuthShell";
import { apiRequest, ApiError } from "../services/http";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function InfoIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z" stroke="currentColor" strokeWidth="2" />
      <path d="M12 10v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 7h.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [devLink, setDevLink] = useState<string>("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setDevLink("");
    setLoading(true);

    try {
      const res = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: { email },
      });

      const msg = (res.data as any)?.message || "Si el correo existe, se envió un enlace para restablecer la contraseña.";
      setMessage(String(msg));
      const link = (res.data as any)?.resetUrl;
      if (typeof link === "string") setDevLink(link);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setError(body?.message || "No se pudo enviar el enlace.");
      } else {
        setError("No se pudo enviar el enlace.");
      }
    } finally {
      setLoading(false);
    }
  };

  const showDevLink = Boolean((import.meta as any).env?.DEV) && !!devLink;

  return (
    <AuthShell
      title="Restablecer acceso"
      subtitle="Escribe tu correo. Si existe una cuenta, enviaremos un enlace para cambiar la contraseña."
      backTo={{ to: "/login", label: "Volver" }}
      footer={
        <div className="flex items-center justify-between text-sm">
          <div className="text-gray-600 dark:text-gray-400">¿Ya tienes acceso?</div>
          <Link className="text-blue-700 dark:text-blue-300 font-extrabold hover:underline" to="/login">
            Iniciar sesión
          </Link>
        </div>
      }
    >
      {error && (
        <div className="rounded-2xl bg-red-50 ring-1 ring-red-100 p-4 text-sm text-red-800 font-semibold">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-100 p-4 text-sm text-emerald-900 font-semibold">
          {message}
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        <label className="block">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Correo</div>
          <input
            type="email"
            placeholder="correo@ejemplo.com"
            className={classNames(
              "mt-2 w-full rounded-xl bg-gray-50 dark:bg-slate-950/40 border border-gray-200 dark:border-white/10 px-3 py-2.5 text-sm",
              "focus:outline-none focus:ring-2 focus:ring-blue-200/60 focus:border-blue-300",
              "dark:focus:ring-blue-500/25 dark:focus:border-blue-500/50"
            )}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <button
          type="submit"
          className="w-full px-4 py-3 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60"
          disabled={loading}
        >
          {loading ? "Enviando..." : "Enviar enlace"}
        </button>

        <div className="rounded-2xl bg-white ring-1 ring-gray-100 p-4 flex items-start gap-3 dark:bg-slate-950/40 dark:ring-white/10">
          <div className="w-9 h-9 rounded-2xl bg-blue-600/10 text-blue-700 dark:bg-blue-500/10 dark:text-blue-200 ring-1 ring-blue-600/15 dark:ring-blue-500/20 flex items-center justify-center">
            <InfoIcon className="w-5 h-5" />
          </div>
          <div className="text-xs leading-relaxed text-gray-600 dark:text-gray-400">
            Por seguridad, siempre mostramos la misma respuesta, incluso si el correo no está registrado.
          </div>
        </div>

        {showDevLink && (
          <div className="rounded-2xl bg-white ring-1 ring-gray-100 p-4 dark:bg-slate-950/40 dark:ring-white/10">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Dev link</div>
            <a className="mt-2 block text-sm text-blue-700 dark:text-blue-300 font-extrabold underline break-all" href={devLink}>
              {devLink}
            </a>
          </div>
        )}
      </form>
    </AuthShell>
  );
}
