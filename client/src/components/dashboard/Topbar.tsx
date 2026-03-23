import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import CartDrawer from "../shop/CartDrawer";
import { cartTotal, clearCart, getCartItems, removeFromCart, subscribeCart, type CartItem } from "../../services/cart";
import { fetchNotificationChanges, fetchNotifications, markAllNotificationsRead, markNotificationRead, type NotificationItem } from "../../services/notifications";
import ThemeToggle from "../ui/ThemeToggle";

type User = { name: string; email: string } | null;

type Props = {
  title?: string;
  user: User;
  onToggleSidebar: () => void;
  onLogout: () => void;
  onOpenProfile: () => void;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  const a = parts[0][0] || "U";
  const b = parts.length > 1 ? (parts[parts.length - 1][0] || "") : "";
  return (a + b).toUpperCase();
}

function money(n: number) {
  const value = Number(n || 0);
  try {
    return new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(value);
  } catch {
    return `Q${value.toFixed(2)}`;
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

function BellIcon({ className }: { className?: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 7h18s-3 0-3-7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function Topbar({ title, user, onToggleSidebar, onLogout, onOpenProfile }: Props) {
  const navigate = useNavigate();

  const [userOpen, setUserOpen] = useState(false);
  const userBtnRef = useRef<HTMLButtonElement | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());

  const [notifOpen, setNotifOpen] = useState(false);
  const notifBtnRef = useRef<HTMLButtonElement | null>(null);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifUnread, setNotifUnread] = useState(0);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const lastNotifIdRef = useRef(0);

  useEffect(() => {
    return subscribeCart((items) => setCartItems(items));
  }, []);

  const loadNotifications = async (opts?: { quiet?: boolean; delta?: boolean }) => {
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

  useEffect(() => {
    loadNotifications({ quiet: true, delta: false }).catch(() => null);
    const tick = () => loadNotifications({ quiet: true, delta: true }).catch(() => null);
    const id = window.setInterval(() => tick(), 45000);

    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    loadNotifications({ quiet: false, delta: false }).catch(() => null);
  }, [notifOpen]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (userBtnRef.current && userBtnRef.current.contains(t)) return;
      if (notifBtnRef.current && notifBtnRef.current.contains(t)) return;
      setUserOpen(false);
      setNotifOpen(false);
    };
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);

  const cartCount = cartItems.length;
  const notifCount = notifUnread;
  const total = cartTotal();

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-950/80 backdrop-blur border-b border-gray-100 dark:border-white/10 dark:border-white/10">
        <div className="w-full px-3 sm:px-4 lg:px-6 xl:px-8">
          <div className="h-20 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button className="lg:hidden p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-900" onClick={onToggleSidebar} aria-label="Abrir menu">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M4 6h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M4 12h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>

              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-extrabold">CF</div>
                <div className="leading-tight">
                  <div className="text-gray-800 dark:text-gray-100 font-extrabold tracking-tight">C.FUTURO</div>
                  {title && <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{title}</div>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Cart */}
              <button
                className="relative p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-900"
                onClick={() => setCartOpen(true)}
                aria-label="Carrito"
              >
                <CartIcon className="w-5 h-5 text-gray-700 dark:text-gray-100" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-blue-600 text-white text-[11px] font-extrabold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>


              <ThemeToggle compact />

              {/* Notifications */}
              <div className="relative">
                <button
                  ref={notifBtnRef}
                  className="relative p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-900"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notificaciones"
                >
                  <BellIcon className="text-gray-700 dark:text-gray-100" />
                  {notifCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-gray-900 text-white text-[11px] font-extrabold flex items-center justify-center">
                      {notifCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-[340px] max-w-[90vw] rounded-2xl bg-white dark:bg-slate-950 shadow-lg ring-1 ring-black/5 dark:ring-white/10 overflow-hidden">
                    <div className="px-4 py-3 border-b border-gray-100 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Notificaciones</div>
                        <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">Actividad reciente</div>
                      </div>
                      <button
                        className="px-3 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 dark:ring-white/10 hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-900 disabled:opacity-50"
                        onClick={async () => { try { await markAllNotificationsRead(); await loadNotifications({ quiet: true }); } catch { /* ignore */ } }}
                        disabled={notifUnread === 0}
                      >
                        Limpiar
                      </button>
                    </div>

                    <div className="max-h-[360px] overflow-auto">
                      {notifLoading ? (
                        <div className="p-4 text-sm text-gray-600 dark:text-gray-300">Cargando...</div>
                      ) : notifs.length === 0 ? (
                        <div className="p-4 text-sm text-gray-600 dark:text-gray-300">Sin notificaciones por ahora.</div>
                      ) : (
                        <div className="divide-y divide-gray-100 dark:divide-white/10">
                          {notifs.map((n) => (
                            <button
                              key={n.id}
                              className="w-full text-left p-4 hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-900"
                              onClick={async () => {
                                setNotifOpen(false);
                                try {
                                  await markNotificationRead(n.id);
                                  await loadNotifications({ quiet: true });
                                } catch {
                                  // ignore
                                }
                                const href = String((n as any).link_url || "").trim();
                                if (href) navigate(href);
                              }}
                            >
                              <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{n.title}</div>
                              {(n as any).message && <div className="mt-1 text-sm text-gray-600 dark:text-gray-300 line-clamp-2">{(n as any).message}</div>}
                              <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">{new Date(String((n as any).created_at)).toLocaleString()}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User */}
              <div className="relative">
                <button
                  ref={userBtnRef}
                  className="flex items-center gap-2 pl-2 pr-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-900"
                  onClick={() => {
                    setUserOpen((v) => !v);
                    onOpenProfile();
                  }}
                >
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20 flex items-center justify-center font-extrabold">
                    {initials(user?.name || "Usuario")}
                  </div>
                  <div className="hidden sm:block text-left leading-tight">
                    <div className="text-sm font-bold text-gray-800 max-w-[160px] truncate">{user?.name || "Usuario"}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 max-w-[160px] truncate">{user?.email || ""}</div>
                  </div>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-gray-500 dark:text-gray-400">
                    <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

                {userOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-950 shadow-lg ring-1 ring-black/5 dark:ring-white/10 overflow-hidden">
                    <button className="w-full text-left px-4 py-3 text-sm hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-900" onClick={() => setUserOpen(false)}>
                      Mi perfil
                    </button>
                    <button
                      className="w-full text-left px-4 py-3 text-sm text-red-700 hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-900"
                      onClick={() => {
                        setUserOpen(false);
                        onLogout();
                      }}
                    >
                      Cerrar sesion
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onRemove={(id) => removeFromCart(id)}
        footer={
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">Total</div>
              <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{money(total)}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="px-4 py-2 rounded-xl bg-white text-gray-800 font-extrabold ring-1 ring-gray-200 dark:ring-white/10 hover:bg-gray-50 dark:bg-slate-900 dark:hover:bg-slate-900 disabled:opacity-50"
                onClick={() => clearCart()}
                disabled={cartItems.length === 0}
              >
                Vaciar
              </button>
              <button
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-50"
                onClick={() => {
                  setCartOpen(false);
                  navigate("/checkout");
                }}
                disabled={cartItems.length === 0}
              >
                Comprar
              </button>
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">El pago se completa en Checkout.</div>
          </div>
        }
      />
    </>
  );
}







