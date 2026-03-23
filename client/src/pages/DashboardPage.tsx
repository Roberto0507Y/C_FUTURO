import { useEffect, useState } from "react";
import { profileRequest, logoutRequest } from "../services/auth.service";
import { ApiError } from "../services/http";
import { Link, useNavigate } from "react-router-dom";

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await profileRequest();
        if (!alive) return;
        setUser((res.data as any).user ?? (res.data as any));
      } catch (err) {
        if (!alive) return;
        if (err instanceof ApiError && err.status === 401) {
          setError("Necesitas iniciar sesion.");
          return;
        }
        setError("No se pudo cargar el perfil.");
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  const onLogout = async () => {
    try {
      await logoutRequest();
    } finally {
      navigate("/");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 px-4 md:px-6 lg:px-8 xl:px-10 py-10">
      <div className="w-full max-w-[1200px] mx-auto bg-white dark:bg-slate-900 rounded-2xl shadow-sm ring-1 ring-gray-100 dark:ring-white/10 p-6 sm:p-8">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Dashboard</h1>
          <button className="text-red-700 hover:underline" onClick={onLogout}>
            Cerrar sesion
          </button>
        </div>

        {error && (
          <p className="text-red-600">
            {error} <Link to="/login" className="text-blue-700 hover:underline">Ir a login</Link>
          </p>
        )}

        {user && (
          <div className="space-y-2">
            <p>
              <span className="font-semibold">Usuario:</span> {user.email}
            </p>
            <p>
              <span className="font-semibold">Rol:</span> {user.role}
            </p>
          </div>
        )}

        <div className="mt-6">
          <Link className="text-blue-700 hover:underline" to="/courses">
            Ver cursos
          </Link>
        </div>
      </div>
    </div>
  );
}
