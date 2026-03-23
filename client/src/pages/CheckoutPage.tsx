import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import RequireLoginCard from "../components/shop/RequireLoginCard";
import { ApiError, apiRequest, getAuthToken, subscribeAuthToken } from "../services/http";
import { profileRequest } from "../services/auth.service";
import { cartTotal, getCartItems, removeFromCart, subscribeCart, type CartItem } from "../services/cart";
import Footer from "../components/Footer";
import { useToast } from "../components/ui/ToastProvider";

function money(n: number) {
  const value = Number(n || 0);
  try {
    return new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(value);
  } catch {
    return `Q${value.toFixed(2)}`;
  }
}

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function normalizeRole(role: string | null) {
  if (!role) return "";
  return String(role).toLowerCase().trim();
}

function CartIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M6 6h15l-1.5 8.5H7.5L6 6Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M6 6l-2-3H2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" fill="currentColor" />
      <path d="M18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" fill="currentColor" />
    </svg>
  );
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const voucherInputRef = useRef<HTMLInputElement | null>(null);

  const [token, setToken] = useState<string | null>(() => getAuthToken());
  const signedIn = !!token;

  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());
  const total = cartTotal();
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(() => {
    const first = getCartItems()?.[0]?.course_id;
    return typeof first === "number" ? first : null;
  });

  useEffect(() => {
    if (cartItems.length === 0) {
      if (selectedCourseId !== null) setSelectedCourseId(null);
      return;
    }

    // If the selected course was removed from the cart, fallback to the first available item.
    if (selectedCourseId === null || !cartItems.some((c) => c.course_id === selectedCourseId)) {
      setSelectedCourseId(cartItems[0].course_id);
    }
  }, [cartItems, selectedCourseId]);

  const selectedItem = useMemo(() => {
    if (cartItems.length === 0) return null;
    return cartItems.find((c) => c.course_id === selectedCourseId) || cartItems[0];
  }, [cartItems, selectedCourseId]);

  const [profileLoading, setProfileLoading] = useState(false);
  const [profileRole, setProfileRole] = useState<string | null>(null);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [payingCourseId, setPayingCourseId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"transferencia" | "deposito" | "tarjeta">("transferencia");

  const [paymentLink, setPaymentLink] = useState<string | null>(null);
  const [voucherFile, setVoucherFile] = useState<File | null>(null);
  const [voucherUploading, setVoucherUploading] = useState(false);
  const [voucherUrl, setVoucherUrl] = useState<string | null>(null);
  const [voucherKey, setVoucherKey] = useState<string | null>(null);
  const [voucherNote, setVoucherNote] = useState("");

  useEffect(() => subscribeAuthToken((t) => setToken(t)), []);
  useEffect(() => subscribeCart((items) => setCartItems(items)), []);

  useEffect(() => {
    if (!token) {
      setProfileRole(null);
      return;
    }

    setProfileLoading(true);
    profileRequest()
      .then((res) => {
        const u = (res.data as any)?.user;
        const role = (u?.role as string | undefined) || null;
        setProfileRole(role ? normalizeRole(role) : null);
      })
      .catch(() => {
        setProfileRole(null);
      })
      .finally(() => setProfileLoading(false));
  }, [token]);

  useEffect(() => {
    setPaymentLink(null);
    setVoucherFile(null);
    setVoucherUrl(null);
    setVoucherKey(null);
    setVoucherNote("");

    if (!token) return;
    if (!selectedItem) return;

    const price = Number(selectedItem.price || 0);
    const isFree = !Number.isFinite(price) || price <= 0;
    if (isFree) return;

    apiRequest(`/api/courses/${selectedItem.course_id}/payment`)
      .then((res) => {
        const link = String((res.data as any)?.payment_link || "").trim();
        setPaymentLink(link || null);
      })
      .catch(() => {
        setPaymentLink(null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, selectedItem?.course_id]);

  const requestLogin = () => {
    localStorage.setItem("post_login_redirect", "/checkout");
    navigate("/login");
  };

  const onEnrollFree = async (item: CartItem) => {
    setError("");
    setNotice("");
    setPayingCourseId(item.course_id);

    try {
      await apiRequest(`/api/courses/${item.course_id}/enroll`, { method: "POST" });
      removeFromCart(item.course_id);
      setNotice(`Listo: ya estas suscrito a ${item.name}.`);
      toast({ title: "Inscripcion completada", description: `Ya estas suscrito a ${item.name}.`, variant: "success" });
    } catch (err) {
      if (err instanceof ApiError) {
        const msg = (((err.body as any)?.message as string) || "No se pudo inscribir.");
        setError(msg);
        toast({ title: "No se pudo inscribir", description: msg, variant: "error" });
      } else {
        setError("No se pudo inscribir.");
      toast({ title: "No se pudo inscribir", description: "Intenta de nuevo.", variant: "error" });
      }
    } finally {
      setPayingCourseId(null);
    }
  };

  const onRegisterPayment = async (item: CartItem) => {
    setError("");
    setNotice("");
    setPayingCourseId(item.course_id);

    try {
      if (!voucherUrl && !voucherKey) {
        throw new Error("Sube tu voucher antes de registrar el pago.");
      }

      await apiRequest(`/api/course-payments`, {
        method: "POST",
        body: {
          course_id: item.course_id,
          amount: Number(item.price || 0),
          payment_method: paymentMethod,
          voucher_url: voucherUrl,
          voucher_key: voucherKey,
          voucher_filename: voucherFile?.name || null,
          voucher_note: voucherNote || null,
        },
      });

      removeFromCart(item.course_id);
      const msg = `Pago registrado. Queda pendiente de confirmacion para habilitar ${item.name}.`;
      setNotice(msg);
      toast({ title: "Pago registrado", description: msg, variant: "success" });
    } catch (err) {
      if (err instanceof ApiError) {
        const msg = (((err.body as any)?.message as string) || "No se pudo registrar el pago");
        setError(msg);
        toast({ title: "No se pudo registrar el pago", description: msg, variant: "error" });
      } else {
        const msg = err instanceof Error ? err.message : "No se pudo registrar el pago";
        setError(msg);
        toast({ title: "No se pudo registrar el pago", description: msg, variant: "error" });
      }
    } finally {
      setPayingCourseId(null);
    }
  };

  const uploadVoucher = async () => {
    if (!voucherFile) {
      const msg = "Selecciona un archivo (PDF o imagen) antes de subir el voucher.";
      setError(msg);
      toast({ title: "Falta archivo", description: msg, variant: "info" });
      return;
    }
    setVoucherUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", voucherFile, voucherFile.name);
      const res = await apiRequest("/api/uploads/payment-voucher", { method: "POST", body: fd });
      const url = String((res.data as any)?.url || "");
      const key = String((res.data as any)?.key || "");
      if (!url && !key) throw new Error("No se recibio url/key del voucher");
      setVoucherUrl(url || null);
      setVoucherKey(key || null);
      toast({ title: "Voucher subido", description: "Ya puedes registrar el pago.", variant: "success" });
    } catch (err) {
      const msg = err instanceof ApiError ? String((err.body as any)?.message || "No se pudo subir") : "No se pudo subir";
      setError(msg);
      toast({ title: "No se pudo subir voucher", description: msg, variant: "error" });
    } finally {
      setVoucherUploading(false);
    }
  };

  const role = normalizeRole(profileRole);
  const isStudent = role === "alumno" || role === "student";
  const canCheckout = signedIn && !profileLoading && isStudent;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <div className="w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10 py-8 space-y-6">
        <div className="rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-extrabold">
                <CartIcon className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Checkout</div>
                <div className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900">Finaliza tu compra</div>
                <div className="mt-1 text-sm text-gray-600">Registra tu pago y un administrador lo confirmara para habilitar el curso.</div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Link
                to="/courses"
                className="px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50"
              >
                Seguir viendo cursos
              </Link>
              <button
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
                onClick={() => navigate("/dashboard")}
              >
                Ir a mi dashboard
              </button>
            </div>
          </div>
        </div>

        {notice && (
          <div className="rounded-2xl bg-white shadow-sm ring-1 ring-blue-100 p-5">
            <div className="text-sm font-semibold text-gray-800">{notice}</div>
          </div>
        )}
        {error && (
          <div className="rounded-2xl bg-white shadow-sm ring-1 ring-red-100 p-5">
            <div className="text-sm font-semibold text-red-700">{error}</div>
          </div>
        )}

        {cartItems.length === 0 || !selectedItem ? (
          <div className="rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-8">
            <div className="text-sm font-semibold text-gray-900">Tu carrito esta vacio.</div>
            <div className="mt-1 text-sm text-gray-600">Explora cursos y agrega los que quieras comprar.</div>
            <div className="mt-5">
              <Link
                to="/courses"
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700"
              >
                Explorar cursos
              </Link>
            </div>
          </div>
        ) : (
          (() => {
            const price = Number(selectedItem.price || 0);
            const isFree = !Number.isFinite(price) || price <= 0;
            const busy = payingCourseId === selectedItem.course_id;
            const teacherLabel = ((selectedItem.teacher_name || "") + " " + (selectedItem.teacher_lastname || "")).trim();

            return (
              <div className="rounded-3xl bg-white shadow-sm ring-1 ring-gray-100 p-6 lg:p-8">
                <div className="text-sm text-gray-500">
                  <Link className="hover:text-gray-800" to="/">
                    Inicio
                  </Link>{" "}
                  <span className="text-gray-300">/</span>{" "}
                  <Link className="hover:text-gray-800" to="/courses">
                    Cursos
                  </Link>{" "}
                  <span className="text-gray-300">/</span>{" "}
                  <span className="text-blue-600 font-semibold">Checkout</span>{" "}
                  <span className="text-gray-300">/</span>{" "}
                  <span className="text-gray-900 font-semibold">{selectedItem.name}</span>
                </div>

                <div className="mt-5 grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-12">
                  <div className="flex flex-col gap-4">
                    <div className="flex gap-4">
                      <div className="hidden sm:flex flex-col gap-3">
                        {cartItems.map((it) => {
                          const active = it.course_id === selectedItem.course_id;
                          return (
                            <button
                              key={it.course_id}
                              type="button"
                              onClick={() => setSelectedCourseId(it.course_id)}
                              className={classNames(
                                "w-20 rounded-xl overflow-hidden ring-1 bg-white shadow-sm",
                                active ? "ring-blue-200" : "ring-gray-200 hover:ring-gray-300"
                              )}
                              title={it.name}
                            >
                              <div className="aspect-square bg-gray-100">
                                {it.image ? (
                                  <img src={it.image} alt="" className="h-full w-full object-cover" />
                                ) : (
                                  <div className="h-full w-full bg-gradient-to-br from-blue-100 to-gray-100" />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex-1">
                        <div className="rounded-3xl overflow-hidden shadow-xl ring-1 ring-gray-200 bg-gray-100">
                          <div className="relative h-[420px]">
                            {selectedItem.image ? (
                              <img src={selectedItem.image} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <div className="h-full w-full bg-gradient-to-br from-blue-100 via-gray-50 to-gray-100" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-black/0 to-black/0" />
                            <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
                              <div className="min-w-0">
                                <div className="text-white text-xl font-extrabold truncate">{selectedItem.name}</div>
                                <div className="mt-1 text-white/80 text-sm truncate">Maestro: {teacherLabel || "—"}</div>
                              </div>
                              <div className="shrink-0 rounded-2xl bg-white/10 backdrop-blur px-3 py-2 ring-1 ring-white/20">
                                <div className="text-[11px] font-semibold uppercase tracking-wide text-white/80">Precio</div>
                                <div className="text-white font-extrabold">{isFree ? "Gratis" : money(price)}</div>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 sm:hidden flex gap-3 overflow-x-auto pb-1">
                          {cartItems.map((it) => {
                            const active = it.course_id === selectedItem.course_id;
                            const p = Number(it.price || 0);
                            const free = !Number.isFinite(p) || p <= 0;
                            return (
                              <button
                                key={it.course_id}
                                type="button"
                                onClick={() => setSelectedCourseId(it.course_id)}
                                className={classNames(
                                  "w-24 shrink-0 rounded-xl overflow-hidden ring-1 bg-white shadow-sm",
                                  active ? "ring-blue-200" : "ring-gray-200 hover:ring-gray-300"
                                )}
                                title={it.name}
                              >
                                <div className="aspect-[4/3] bg-gray-100">
                                  {it.image ? (
                                    <img src={it.image} alt="" className="h-full w-full object-cover" />
                                  ) : (
                                    <div className="h-full w-full bg-gradient-to-br from-blue-100 to-gray-100" />
                                  )}
                                </div>
                                <div className="px-2 py-2 text-left">
                                  <div className="text-xs font-bold text-gray-900 line-clamp-1">{it.name}</div>
                                  <div className="mt-0.5 text-[11px] text-gray-500 line-clamp-1">{free ? "Gratis" : money(p)}</div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="w-full">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 max-w-xl">{selectedItem.name}</h1>
                        <div className="mt-2 text-sm text-gray-600">
                          Maestro: <span className="font-semibold text-gray-900">{teacherLabel || "—"}</span>
                        </div>
                        <div className="mt-1 text-sm text-gray-600">Curso #{selectedItem.course_id}</div>
                      </div>

                      <button
                        type="button"
                        className="shrink-0 px-3 py-2 rounded-xl bg-white ring-1 ring-gray-200 text-sm font-extrabold text-gray-800 hover:bg-gray-50 disabled:opacity-60"
                        onClick={() => {
                          removeFromCart(selectedItem.course_id);
                          toast({ title: "Quitado del carrito", description: selectedItem.name, variant: "info" });
                        }}
                        disabled={busy}
                      >
                        Quitar
                      </button>
                    </div>

                    <div className="mt-6 rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Precio</div>
                          <div className="mt-1 text-2xl font-extrabold text-gray-900">{isFree ? "Gratis" : money(price)}</div>
                          <div className="mt-1 text-sm text-gray-600">Acceso al curso, materiales y actividades.</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Total del carrito</div>
                          <div className="mt-1 text-lg font-extrabold text-gray-900">{money(total)}</div>
                          <div className="mt-1 text-xs text-gray-500">{cartItems.length} curso(s)</div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6">
                      {!signedIn ? (
                        <RequireLoginCard
                          subtitle="Inicia sesion para comprar o inscribirte en los cursos del carrito."
                          onLogin={requestLogin}
                          secondaryLabel="Volver al catalogo"
                          secondaryHref="/courses"
                        />
                      ) : profileLoading ? (
                        <div className="rounded-2xl bg-white ring-1 ring-gray-100 p-5 text-sm text-gray-600">
                          Cargando perfil...
                        </div>
                      ) : !profileRole ? (
                        <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                          <div className="text-sm font-extrabold text-gray-900">No se pudo validar tu rol</div>
                          <div className="mt-1 text-sm text-gray-600">Recarga la pagina o vuelve a iniciar sesion.</div>
                        </div>
                      ) : !isStudent ? (
                        <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-5">
                          <div className="text-sm font-extrabold text-gray-900">Tu rol no puede comprar</div>
                          <div className="mt-1 text-sm text-gray-600">Debes iniciar sesion como alumno para pagar o inscribirte.</div>
                        </div>
                      ) : isFree ? (
                        <div className="rounded-2xl bg-white ring-1 ring-gray-100 p-5">
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Inscripcion</div>
                          <div className="mt-1 text-sm text-gray-600">Este curso es gratis. Se habilita al instante.</div>
                          <button
                            className="mt-4 w-full px-5 py-3 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60"
                            onClick={() => onEnrollFree(selectedItem)}
                            disabled={!canCheckout || busy}
                          >
                            {busy ? "Procesando..." : "Inscribirme gratis"}
                          </button>
                        </div>
                      ) : (
                        <div className={classNames("rounded-2xl bg-white ring-1 ring-gray-100 p-5", busy ? "opacity-60 pointer-events-none" : "")}>
                          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Checkout</div>
                          <div className="mt-1 text-sm text-gray-600">Selecciona el metodo y registra el pago (queda pendiente).</div>

                          <div className="mt-4 space-y-3">
                            <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-4">
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Link de pago</div>
                              <div className="mt-1 text-sm text-gray-700">
                                {paymentLink ? "Abre el link para pagar y luego sube el voucher." : "Aun no hay link configurado para este curso."}
                              </div>
                              <div className="mt-3 flex flex-col sm:flex-row gap-2">
                                <a
                                  href={paymentLink || undefined}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={classNames(
                                    "inline-flex items-center justify-center px-4 py-2.5 rounded-xl font-extrabold",
                                    paymentLink
                                      ? "bg-white text-gray-900 ring-1 ring-gray-200 hover:bg-gray-50"
                                      : "bg-white text-gray-400 ring-1 ring-gray-200 pointer-events-none"
                                  )}
                                >
                                  Abrir link de pago
                                </a>
                              </div>
                            </div>

                            <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-4">
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Voucher</div>
                              <div className="mt-2 grid grid-cols-1 gap-3">
                                <input
                                  ref={voucherInputRef}
                                  type="file"
                                  accept="application/pdf,image/*"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0] || null;
                                    setVoucherFile(f);
                                    setVoucherUrl(null);
                                    setVoucherKey(null);
                                  }}
                                  disabled={!canCheckout || busy || voucherUploading}
                                  className="hidden"
                                />

                                <button
                                  type="button"
                                  className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-60 text-left"
                                  onClick={() => voucherInputRef.current?.click()}
                                  disabled={!canCheckout || busy || voucherUploading}
                                >
                                  {voucherFile ? "Cambiar archivo" : "Abrir archivo"}
                                </button>

                                {voucherFile && (
                                  <div className="text-xs text-gray-600">
                                    Archivo: <span className="font-bold">{voucherFile.name}</span>
                                  </div>
                                )}

                                {(voucherUrl || voucherKey) && (
                                  <div className="text-xs text-emerald-700 font-semibold">Voucher subido.</div>
                                )}

                                {voucherFile && (
                                  <button
                                    type="button"
                                    className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-60"
                                    onClick={uploadVoucher}
                                    disabled={!canCheckout || busy || voucherUploading}
                                  >
                                    {voucherUploading ? "Subiendo..." : "Subir voucher"}
                                  </button>
                                )}

                                <label className="block">
                                  <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Nota (opcional)</div>
                                  <input
                                    className="mt-1 w-full px-3 py-2 rounded-xl bg-white ring-1 ring-gray-200 text-sm font-semibold text-gray-900"
                                    value={voucherNote}
                                    onChange={(e) => setVoucherNote(e.target.value)}
                                    placeholder="Ej: No. autorizacion / referencia"
                                    disabled={!canCheckout || busy || voucherUploading}
                                  />
                                </label>
                              </div>
                            </div>

                            <label className="block">
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Metodo de pago</div>
                              <select
                                className="mt-2 w-full px-3 py-2 rounded-xl bg-gray-50 ring-1 ring-gray-200 text-sm font-semibold text-gray-900"
                                value={paymentMethod}
                                onChange={(e) => setPaymentMethod(e.target.value as any)}
                                disabled={!canCheckout || busy}
                              >
                                <option value="transferencia">Transferencia</option>
                                <option value="deposito">Depósito</option>
                                <option value="tarjeta">Tarjeta</option>
                              </select>
                            </label>

                            <button
                              className="w-full px-5 py-3 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-60"
                              onClick={() => onRegisterPayment(selectedItem)}
                              disabled={!canCheckout || busy || (!voucherUrl && !voucherKey)}
                            >
                              {busy ? "Procesando..." : "Registrar pago"}
                            </button>

                            <div className="text-xs text-gray-500">
                              Un administrador confirmara el pago para desbloquear el curso. Si ya pagaste, registra el pago aqui.
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-6 rounded-3xl bg-gradient-to-br from-blue-600 to-blue-500 text-white shadow-md p-6">
                      <div className="text-xs font-semibold uppercase tracking-wide text-white/80">Consejo</div>
                      <div className="mt-2 text-xl font-extrabold">Aprende hoy. Construye el futuro.</div>
                      <div className="mt-2 text-sm text-white/90">
                        Si tu pago queda pendiente, un administrador lo confirmara para desbloquear el curso.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()
        )}
      </div>
      <Footer />
    </div>
  );
}


