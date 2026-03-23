import { Link, useLocation, useNavigate } from "react-router-dom";

function LogoMark() {
  return (
    <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 text-white flex items-center justify-center font-extrabold ring-1 ring-white/10 shadow-sm">
      CF
    </div>
  );
}

function ActivePill({ children }: { children: React.ReactNode }) {
  return (
    <span className="px-4 py-2 rounded-xl bg-blue-600/10 text-blue-700 font-extrabold ring-1 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/30">
      {children}
    </span>
  );
}

type Props = {
  variant?: "default" | "login";
};

export default function AuthTopNav({ variant = "default" }: Props) {
  const nav = useNavigate();
  const { pathname } = useLocation();

  const onBack = () => {
    if (window.history.length > 1) nav(-1);
    else nav("/");
  };

  const minimal = variant === "login";

  return (
    <header className="sticky top-0 z-30 bg-white/70 backdrop-blur border-b border-gray-100 dark:bg-slate-950/70 dark:border-white/10">
      <div className="w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10">
        <div className="h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3">
            <LogoMark />
            <div className="font-extrabold tracking-tight text-gray-900 dark:text-gray-200">C.FUTURO</div>
          </Link>

          <nav className="flex items-center gap-2">
            {!minimal && (
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 transition dark:bg-slate-900 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-800"
              >
                Inicio
              </button>
            )}

            {!minimal && (
              pathname === "/login" ? (
                <ActivePill>Iniciar sesión</ActivePill>
              ) : (
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl bg-white text-blue-700 font-extrabold ring-1 ring-blue-200 hover:bg-blue-50 transition dark:bg-slate-900 dark:text-blue-200 dark:ring-blue-500/30 dark:hover:bg-slate-800"
                >
                  Iniciar sesión
                </Link>
              )
            )}

            {pathname === "/register" ? (
              <span className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold shadow-sm ring-1 ring-blue-500/30">
                Registrarse
              </span>
            ) : (
              <Link
                to="/register"
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 shadow-sm transition"
              >
                Registrarse
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}
