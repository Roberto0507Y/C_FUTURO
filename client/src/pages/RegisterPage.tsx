import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { registerRequest } from "../services/auth.service";
import { ApiError } from "../services/http";
import { useToast } from "../components/ui/ToastProvider";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function FieldIcon({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500">
      {children}
    </div>
  );
}

function Input({
  label,
  icon,
  hint,
  ...props
}: {
  label: string;
  icon?: React.ReactNode;
  hint?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <div className="flex items-center justify-between gap-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</div>
        {hint ? <div className="text-xs text-gray-500">{hint}</div> : null}
      </div>

      <div className="relative mt-2">
        {icon ? <FieldIcon>{icon}</FieldIcon> : null}
        <input
          {...props}
          className={classNames(
            "w-full h-11 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 px-4 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400",
            icon ? "pl-10" : "",
            "focus:outline-none focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-500/30 focus:border-blue-300",
            props.className
          )}
        />
      </div>
    </label>
  );
}

function Select({
  label,
  icon,
  children,
  ...props
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="block">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</div>

      <div className="relative mt-2">
        {icon ? <FieldIcon>{icon}</FieldIcon> : null}
        <select
          {...props}
          className={classNames(
            "w-full h-11 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 px-4 text-sm text-gray-900 dark:text-gray-100",
            icon ? "pl-10" : "",
            "focus:outline-none focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-500/30 focus:border-blue-300",
            props.className
          )}
        >
          {children}
        </select>

        <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M7 10l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </label>
  );
}

function IconUser() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20 21a8 8 0 10-16 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 13a4 4 0 100-8 4 4 0 000 8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconId() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7a3 3 0 013-3h10a3 3 0 013 3v10a3 3 0 01-3 3H7a3 3 0 01-3-3V7z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 10h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 14h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function IconPhone() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 01-2.18 2 19.8 19.8 0 01-8.63-3.07 19.5 19.5 0 01-6-6A19.8 19.8 0 012.08 4.18 2 2 0 014.06 2h3a2 2 0 012 1.72c.12.86.3 1.7.54 2.5a2 2 0 01-.45 2.11L8.1 9.9a16 16 0 006 6l1.57-1.59a2 2 0 012.11-.45c.8.24 1.64.42 2.5.54A2 2 0 0122 16.92z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconCalendar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M8 2v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 2v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M3 10h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M5 6h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function IconPin() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 22s7-4.35 7-11a7 7 0 10-14 0c0 6.65 7 11 7 11z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 11a2 2 0 100-4 2 2 0 000 4z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconMail() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M22 6l-10 7L2 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconLock() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M17 11H7a2 2 0 00-2 2v7a2 2 0 002 2h10a2 2 0 002-2v-7a2 2 0 00-2-2z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 11V7a4 4 0 118 0v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function IconGender() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21v-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M9 19h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 16a6 6 0 100-12 6 6 0 000 12z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    dpi: "",
    phone: "",
    birth_date: "",
    gender: "",
    address: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData((p) => ({
      ...p,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await registerRequest(formData);
      toast({
        title: "Cuenta creada",
        description: "Tu usuario fue registrado correctamente. Ahora puedes iniciar sesión.",
        variant: "success",
      });
      navigate("/login");
    } catch (err) {
      if (err instanceof ApiError) {
        const msg =
          (err.body && typeof err.body === "object" && (err.body as any).message) ||
          (typeof err.body === "string" ? err.body : null) ||
          "Error en registro";
        setError(String(msg));
      } else {
        setError("Error en registro");
      }
      toast({
        title: "No se pudo registrar",
        description: "Revisa los datos e intenta de nuevo.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      <div className="w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="rounded-3xl bg-white dark:bg-slate-900 shadow-sm ring-1 ring-gray-100 dark:ring-white/10 p-8 sm:p-10">
            <div className="flex items-start justify-between gap-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-extrabold">
                  CF
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">C.FUTURO</div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">
                    Crear cuenta
                  </h1>
                </div>
              </div>

              <Link
                to="/login"
                className="text-sm font-extrabold text-blue-700 dark:text-blue-400 hover:underline shrink-0"
              >
                Ya tengo cuenta
              </Link>
            </div>

            <p className="mt-4 text-gray-600 dark:text-gray-300 max-w-2xl">
              Completa tus datos para crear tu cuenta y acceder a tus cursos.
            </p>

            {error && (
              <div className="mt-6 rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-red-200/70 dark:ring-red-400/20 p-4">
                <div className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-8 space-y-6">
              <div className="rounded-2xl bg-gray-50/70 dark:bg-slate-950/40 border border-gray-100 dark:border-white/10 p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Datos personales</div>
                    <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">Información del estudiante</div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input label="Nombre" name="first_name" placeholder="Tu nombre" value={formData.first_name} onChange={handleChange} required icon={<IconUser />} />
                  <Input label="Apellido" name="last_name" placeholder="Tu apellido" value={formData.last_name} onChange={handleChange} required icon={<IconUser />} />

                  <Input label="Fecha de nacimiento" type="date" name="birth_date" value={formData.birth_date} onChange={handleChange} icon={<IconCalendar />} />
                  <Select label="Género" name="gender" value={formData.gender} onChange={handleChange} icon={<IconGender />}>
                    <option value="">Seleccionar</option>
                    <option value="masculino">Masculino</option>
                    <option value="femenino">Femenino</option>
                  </Select>

                  <div className="sm:col-span-2">
                    <Input label="Dirección" name="address" placeholder="Dirección" value={formData.address} onChange={handleChange} icon={<IconPin />} />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-gray-50/70 dark:bg-slate-950/40 border border-gray-100 dark:border-white/10 p-6">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Identificación</div>
                  <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">Documento y contacto</div>
                </div>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input label="DPI" name="dpi" placeholder="Número de DPI" value={formData.dpi} onChange={handleChange} required icon={<IconId />} />
                  <Input label="Teléfono" name="phone" placeholder="Tu teléfono" value={formData.phone} onChange={handleChange} icon={<IconPhone />} />
                </div>
              </div>

              <div className="rounded-2xl bg-gray-50/70 dark:bg-slate-950/40 border border-gray-100 dark:border-white/10 p-6">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Cuenta</div>
                  <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100">Acceso al sistema</div>
                </div>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input label="Correo" type="email" name="email" placeholder="correo@ejemplo.com" value={formData.email} onChange={handleChange} required icon={<IconMail />} />
                  <Input label="Contraseña" type="password" name="password" placeholder="Crea una contraseña" value={formData.password} onChange={handleChange} required icon={<IconLock />} />
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60 transition shadow-sm"
                  disabled={loading}
                >
                  {loading ? "Registrando..." : "Crear cuenta"}
                </button>

                <div className="mt-4 flex items-center justify-between text-sm">
                  <div className="text-gray-600 dark:text-gray-300">Ya tienes cuenta?</div>
                  <Link className="text-blue-700 dark:text-blue-400 font-extrabold hover:underline" to="/login">
                    Iniciar sesión
                  </Link>
                </div>
              </div>
            </form>
          </div>

          <div className="mt-6 text-center text-sm text-gray-600 dark:text-gray-300">
            Al continuar, aceptas las políticas de tu institución.
          </div>
        </div>
      </div>
    </div>
  );
}
