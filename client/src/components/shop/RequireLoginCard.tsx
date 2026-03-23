import { Link } from "react-router-dom";

export default function RequireLoginCard({
  title = "Inicia sesion para comprar",
  subtitle = "Necesitas una cuenta de alumno para continuar.",
  onLogin,
  secondaryLabel,
  secondaryHref,
}: {
  title?: string;
  subtitle?: string;
  onLogin: () => void;
  secondaryLabel?: string;
  secondaryHref?: string;
}) {
  return (
    <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4">
      <div className="text-sm font-extrabold text-gray-900">{title}</div>
      <div className="mt-1 text-sm text-gray-600">{subtitle}</div>
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
          onClick={onLogin}
        >
          Iniciar sesion
        </button>
        {secondaryLabel && secondaryHref ? (
          <Link
            to={secondaryHref}
            className="px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 text-center"
          >
            {secondaryLabel}
          </Link>
        ) : (
          <div />
        )}
      </div>
    </div>
  );
}
