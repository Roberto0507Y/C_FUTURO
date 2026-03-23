import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import AuthShell from "../components/auth/AuthShell";
import { apiRequest, ApiError } from "../services/http";

function useQuery() {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
}

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function EyeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export default function ResetPasswordPage() {
  const q = useQuery();
  const navigate = useNavigate();

  const token = q.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!token) {
      setError("El enlace no es valido o falta el token.");
      return;
    }

    if (password.length < 6) {
      setError("La contrasena debe tener al menos 6 caracteres.");
      return;
    }

    if (password !== confirm) {
      setError("Las contrasenas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: { token, password },
      });

      setMessage((res.data as any)?.message || "Contrasena actualizada.");
      setTimeout(() => navigate("/login"), 900);
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body as any;
        setError(body?.message || "No se pudo cambiar la contrasena.");
      } else {
        setError("No se pudo cambiar la contrasena.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Cambia tu contrasena"
      subtitle="Elige una contrasena nueva para tu cuenta."
      backTo={{ to: "/login", label: "Login" }}
      footer={
        <div className="flex items-center justify-between text-sm">
          <div className="text-gray-600 dark:text-gray-400">Recuerdas tu contrasena?</div>
          <Link className="text-blue-700 dark:text-blue-300 font-extrabold hover:underline" to="/login">
            Volver a login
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
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Nueva contrasena</div>
          <div className="relative mt-2">
            <input
              type={showPass ? "text" : "password"}
              placeholder="Minimo 6 caracteres"
              className={classNames(
                "w-full rounded-xl bg-gray-50 dark:bg-slate-950/40 border border-gray-200 dark:border-white/10 pl-3 pr-11 py-2.5 text-sm",
                "focus:outline-none focus:ring-2 focus:ring-blue-200/60 focus:border-blue-300",
                "dark:focus:ring-blue-500/25 dark:focus:border-blue-500/50"
              )}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute inset-y-0 right-0 px-3 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
              aria-label={showPass ? "Ocultar" : "Mostrar"}
            >
              <EyeIcon className="w-5 h-5" />
            </button>
          </div>
        </label>

        <label className="block">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Confirmar</div>
          <div className="relative mt-2">
            <input
              type={showConfirm ? "text" : "password"}
              placeholder="Repite la contrasena"
              className={classNames(
                "w-full rounded-xl bg-gray-50 dark:bg-slate-950/40 border border-gray-200 dark:border-white/10 pl-3 pr-11 py-2.5 text-sm",
                "focus:outline-none focus:ring-2 focus:ring-blue-200/60 focus:border-blue-300",
                "dark:focus:ring-blue-500/25 dark:focus:border-blue-500/50"
              )}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute inset-y-0 right-0 px-3 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
              aria-label={showConfirm ? "Ocultar" : "Mostrar"}
            >
              <EyeIcon className="w-5 h-5" />
            </button>
          </div>
        </label>

        <button
          type="submit"
          className="w-full px-4 py-3 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60"
          disabled={loading}
        >
          {loading ? "Actualizando..." : "Actualizar contrasena"}
        </button>

        <div className="text-xs text-gray-500 dark:text-gray-400">
          Usa una contrasena que no hayas usado antes.
        </div>
      </form>
    </AuthShell>
  );
}
