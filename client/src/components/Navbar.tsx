import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getAuthToken, subscribeAuthToken } from "../services/http";
import { logoutRequest, refreshTokenRequest } from "../services/auth.service";
import { getCartItems, subscribeCart, removeFromCart, clearCart, cartTotal, type CartItem } from "../services/cart";
import CartDrawer from "./shop/CartDrawer";
import ThemeToggle from "./ui/ThemeToggle";
import { fetchNotificationChanges, fetchNotifications, markAllNotificationsRead, markNotificationRead, type NotificationItem } from "../services/notifications";

type TokenPayload = {
  role?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

function parseJwtPayload(token: string): TokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function initials(first?: string, last?: string) {
  const a = (first || "").trim()[0] || "U";
  const b = (last || "").trim()[0] || "";
  return (a + b).toUpperCase();
}

function dashboardPathForRole(role: string | null) {
  if (role === "admin") return "/admin";
  if (role === "teacher" || role === "maestro") return "/teacher";
  return "/dashboard";
}

function money(n: number) {
  const value = Number(n || 0);
  try {
    return new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(value);
  } catch {
    return `Q${value.toFixed(2)}`;
  }
}

function BellIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 7h18s-3 0-3-7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}


function timeAgo(iso: string) {
  try {
    const t = new Date(String(iso)).getTime();
    if (!Number.isFinite(t)) return "";
    const diff = Math.max(0, Date.now() - t);
    const min = Math.floor(diff / 60000);
    if (min < 1) return "Ahora";
    if (min < 60) return "Hace " + min + " min";
    const h = Math.floor(min / 60);
    if (h < 24) return "Hace " + h + " h";
    const d = Math.floor(h / 24);
    return "Hace " + d + " d";
  } catch {
    return "";
  }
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

function UserIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke="currentColor" strokeWidth="2" />
      <path d="M4 20a8 8 0 0 1 16 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function Navbar() {
  const navigate = useNavigate();

  const [token, setToken] = useState<string | null>(() => getAuthToken());
  const signedIn = !!token;
  const payload = useMemo(() => (token ? parseJwtPayload(token) : null), [token]);

  const role = payload?.role || null;
  const dashboardPath = dashboardPathForRole(role);

  const canShop = role === "alumno" || role === "student";

  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifUnread, setNotifUnread] = useState(0);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const notifBtnRef = useRef<HTMLButtonElement | null>(null);
  const notifWrapRef = useRef<HTMLDivElement | null>(null);
  const lastNotifIdRef = useRef(0);

  const [userOpen, setUserOpen] = useState(false);
  const userBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    return subscribeAuthToken((t) => setToken(t));
  }, []);

  useEffect(() => {
    return subscribeCart((items) => setCartItems(items));
  }, []);

  useEffect(() => {
    if (!token) return;
    refreshTokenRequest().catch(() => null);
  }, [token]);

  useEffect(() => {
    if (!token) {
      setNotifs([]);
      setNotifUnread(0);
      lastNotifIdRef.current = 0;
      return;
    }
    const tick = async () => {
      try {
        await loadNotifications({ quiet: true, delta: true });
      } catch {
        // ignore
      }
    };

    loadNotifications({ quiet: true, delta: false }).catch(() => null);
    const id = window.setInterval(() => tick(), 45000);

    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!token) return;
    if (!notifOpen) return;
    loadNotifications({ quiet: false, delta: false }).catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifOpen, token]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (userBtnRef.current && userBtnRef.current.contains(t)) return;
      if (notifWrapRef.current && notifWrapRef.current.contains(t)) return;
      setUserOpen(false);
      setNotifOpen(false);
    };
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);

  const onLogout = async () => {
    await logoutRequest();
    navigate("/");
  };

  const loadNotifications = async (opts?: { quiet?: boolean; delta?: boolean }) => {
    if (!token) return;
    if (opts?.delta && document.visibilityState !== "visible") return;
    const quiet = !!opts?.quiet;
    if (!quiet) setNotifLoading(true);
    try {
      if (opts?.delta) {
        const data = await fetchNotificationChanges(lastNotifIdRef.current, 20);
        setNotifUnread(data.unread);
        if (data.items.length > 0) {
          const maxId = data.items.reduce((m, x) => (x.id > m ? x.id : m), lastNotifIdRef.current);
          lastNotifIdRef.current = maxId;

          setNotifs((prev) => {
            const byId = new Map<number, NotificationItem>();
            for (const n of data.items) byId.set(n.id, n);
            for (const n of prev) if (!byId.has(n.id)) byId.set(n.id, n);
            return Array.from(byId.values()).sort((a, b) => b.id - a.id).slice(0, 30);
          });
        }
      } else {
        const data = await fetchNotifications(12, false);
        setNotifs(data.items);
        setNotifUnread(data.unread);
        const maxId = data.items.reduce((m, x) => (x.id > m ? x.id : m), 0);
        lastNotifIdRef.current = maxId;
      }
    } catch {
      // ignore
    } finally {
      if (!quiet) setNotifLoading(false);
    }
  };

  const cartCount = cartItems.length;
  const total = cartTotal();

  const onGoToCheckout = () => {
    setCartOpen(false);
    navigate("/checkout");
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur border-b border-gray-100 dark:bg-slate-950/80 dark:border-white/10">
        <div className="w-full max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8 xl:px-10">
          <div className="h-20 flex items-center justify-between gap-4">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 text-white flex items-center justify-center font-extrabold ring-1 ring-white/10">
                CF
              </div>
              <div className="text-gray-900 dark:text-gray-200 font-extrabold tracking-tight">C.FUTURO</div>
            </Link>

            <nav className="flex items-center gap-2 sm:gap-3">
              {!signedIn && (
                <>
                  <Link
                    to="/"
                    className="hidden sm:inline-flex px-3 py-2 rounded-xl text-sm font-extrabold text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-slate-900"
                  >
                    Inicio
                  </Link>
                  <Link
                    to="/courses"
                    className="hidden sm:inline-flex px-3 py-2 rounded-xl text-sm font-extrabold text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-slate-900"
                  >
                    Cursos
                  </Link>
                  <Link
                    to="/about"
                    className="hidden sm:inline-flex px-3 py-2 rounded-xl text-sm font-extrabold text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-slate-900"
                  >
                    Sobre nosotros
                  </Link>
                </>
              )}

              {canShop && (
                <>
                  {/* Cart */}
                  <button
                    className="relative p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-900"
                    onClick={() => setCartOpen(true)}
                    aria-label="Abrir carrito"
                  >
                    <CartIcon className="w-5 h-5 text-gray-800 dark:text-gray-200" />
                    {cartCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-blue-600 text-white text-[11px] font-extrabold flex items-center justify-center">
                        {cartCount}
                      </span>
                    )}
                  </button>
                </>
              )}


              {signedIn && (
                <div className="relative" ref={notifWrapRef}>
                  <button
                    ref={notifBtnRef}
                    className="relative inline-flex items-center justify-center w-11 h-11 rounded-2xl hover:bg-gray-100 transition dark:hover:bg-slate-900"
                    onClick={() => setNotifOpen((v) => !v)}
                    aria-label="Notificaciones"
                  >
                    <BellIcon className="w-5 h-5 text-gray-700 dark:text-gray-300" />
                    {notifUnread > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-blue-600 text-white text-[11px] font-extrabold flex items-center justify-center ring-2 ring-white dark:ring-slate-950">
                        {notifUnread > 99 ? "99+" : notifUnread}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-[360px] max-w-[92vw] rounded-2xl bg-white shadow-lg ring-1 ring-black/5 overflow-hidden dark:bg-slate-900 dark:ring-white/10">
                      <div className="p-4 border-b border-gray-100 dark:border-white/10 flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200">Notificaciones</div>
                          <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{notifUnread} sin leer</div>
                        </div>
                        <button
                          className="text-xs font-extrabold text-blue-700 hover:underline dark:text-blue-200 disabled:opacity-50"
                          disabled={notifUnread === 0}
                          onClick={async () => {
                            try {
                              await markAllNotificationsRead();
                              await loadNotifications({ quiet: true });
                            } catch {
                              // ignore
                            }
                          }}
                        >
                          Marcar todo
                        </button>
                      </div>

                      <div className="max-h-[420px] overflow-auto p-2">
                        {notifLoading ? (
                          <div className="p-3 text-sm text-gray-600 dark:text-gray-300">Cargando...</div>
                        ) : notifs.length === 0 ? (
                          <div className="p-3 text-sm text-gray-600 dark:text-gray-300">Sin notificaciones por ahora.</div>
                        ) : (
                          <div className="space-y-1">
                            {notifs.map((n) => {
                              const unread = !n.read_at;
                              return (
                                <button
                                  key={n.id}
                                  className={
                                    "w-full text-left rounded-2xl px-3 py-3 transition ring-1 " +
                                    (unread
                                      ? "bg-blue-50 ring-blue-100 hover:bg-blue-100/60 dark:bg-blue-500/10 dark:ring-blue-500/20 dark:hover:bg-blue-500/15"
                                      : "bg-white ring-gray-200 hover:bg-gray-50 dark:bg-slate-900 dark:ring-white/10 dark:hover:bg-slate-800")
                                  }
                                  onClick={async () => {
                                    setNotifOpen(false);
                                    try {
                                      await markNotificationRead(n.id);
                                      await loadNotifications({ quiet: true });
                                    } catch {
                                      // ignore
                                    }
                                    const href = String(n.link_url || "").trim();
                                    if (href) navigate(href);
                                  }}
                                >
                                  <div className="flex items-start gap-3">
                                    <div
                                      className={
                                        "mt-0.5 w-9 h-9 rounded-2xl flex items-center justify-center ring-1 " +
                                        (n.type === "assignment"
                                          ? "bg-blue-600/10 text-blue-700 ring-blue-600/15 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-500/20"
                                          : n.type === "material"
                                          ? "bg-emerald-600/10 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-500/20"
                                          : n.type === "announcement"
                                          ? "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/20"
                                          : "bg-gray-100 text-gray-700 ring-gray-200 dark:bg-slate-800 dark:text-gray-200 dark:ring-white/10")
                                      }
                                    >
                                      <span className="text-xs font-extrabold">CF</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="font-extrabold text-sm text-gray-900 dark:text-gray-200 truncate">{n.title}</div>
                                        <div className="shrink-0 text-[11px] text-gray-500 dark:text-gray-400">{timeAgo(n.created_at)}</div>
                                      </div>
                                      <div className="mt-1 text-xs text-gray-600 dark:text-gray-300">{n.message}</div>
                                      {n.course_name ? (
                                        <div className="mt-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400 truncate">{n.course_name}</div>
                                      ) : null}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}              <ThemeToggle compact />

              {!signedIn ? (
                <>
                  <Link
                    to="/login"
                    className="px-4 py-2 rounded-xl bg-white text-blue-700 font-extrabold ring-1 ring-blue-200 hover:bg-blue-50 transition dark:bg-slate-900 dark:text-blue-200 dark:ring-blue-500/30 dark:hover:bg-slate-800"
                  >
                    Iniciar sesion
                  </Link>
                  <Link
                    to="/register"
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 shadow-sm transition"
                  >
                    Registrarse
                  </Link>
                </>
              ) : (
                <div className="relative">
                  <button
                    ref={userBtnRef}
                    className="flex items-center gap-2 pl-2 pr-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-900"
                    onClick={() => setUserOpen((v) => !v)}
                    aria-label="Menu de usuario"
                  >
                    <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-700 dark:bg-blue-500/10 dark:text-blue-200 ring-1 ring-blue-600/15 dark:ring-blue-500/20 flex items-center justify-center font-extrabold">
                      {initials(payload?.first_name, payload?.last_name)}
                    </div>
                    <UserIcon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                  </button>

                  {userOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white shadow-lg ring-1 ring-black/5 overflow-hidden dark:bg-slate-900 dark:ring-white/10">
                      <div className="p-4 border-b border-gray-100 dark:border-white/10">
                        <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200 truncate">
                          {`${payload?.first_name || ""} ${payload?.last_name || ""}`.trim() || "Usuario"}
                        </div>
                        {payload?.email && <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 truncate">{payload.email}</div>}
                      </div>
                      <div className="p-2">
                        <Link
                          to={dashboardPath}
                          className="block px-3 py-2 rounded-xl text-sm font-extrabold text-gray-800 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-slate-800"
                          onClick={() => setUserOpen(false)}
                        >
                          Ir al panel
                        </Link>
                        <button
                          onClick={() => {
                            setUserOpen(false);
                            onLogout();
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl text-sm font-extrabold text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-slate-800"
                        >
                          Cerrar sesion
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </nav>
          </div>
        </div>
      </header>

      {canShop && (
        <CartDrawer
        open={cartOpen}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onRemove={(id) => removeFromCart(id)}
        footer={
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200">Total</div>
              <div className="text-sm font-extrabold text-gray-900 dark:text-gray-200">{money(total)}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50 transition dark:bg-slate-900 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-slate-800"
                onClick={() => clearCart()}
                disabled={cartItems.length === 0}
              >
                Vaciar
              </button>
              <button
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-50 transition"
                onClick={() => {
                  if (cartItems.length === 0) {
                    setCartOpen(false);
                    navigate("/courses");
                    return;
                  }
                  onGoToCheckout();
                }}
              >
                {cartItems.length === 0 ? "Ver cursos" : "Comprar"}
              </button>
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">El pago se completa en Checkout.</div>
          </div>
        }
      />
      )}
    </>
  );
}


