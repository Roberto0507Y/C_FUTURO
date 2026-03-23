import { useEffect } from "react";
import type { CartItem } from "../../services/cart";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function money(n: number) {
  const value = Number(n || 0);
  try {
    return new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(value);
  } catch {
    return `Q${value.toFixed(2)}`;
  }
}

export default function CartDrawer({
  open,
  items,
  onClose,
  onRemove,
  footer,
}: {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onRemove: (courseId: number) => void;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
      <div
        className={classNames(
          "fixed inset-0 z-40 bg-black/30 transition-opacity",
          open ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={onClose}
      />

      <aside
        className={classNames(
          "fixed right-0 top-0 bottom-0 z-50 w-full max-w-md",
          "bg-white dark:bg-gray-950 shadow-2xl ring-1 ring-black/5 dark:ring-gray-800",
          "transition-transform",
          open ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="h-20 px-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Carrito</div>
            <div className="text-lg font-extrabold text-gray-900 dark:text-gray-100">Tus cursos</div>
          </div>
          <button className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800" onClick={onClose} aria-label="Cerrar carrito">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="p-6 overflow-auto h-[calc(100vh-5rem-10rem)]">
          {items.length === 0 ? (
            <div className="rounded-2xl bg-gray-50 dark:bg-gray-900 ring-1 ring-gray-200 dark:ring-gray-800 p-5">
              <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">Tu carrito esta vacio</div>
              <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Agrega cursos y compra cuando estes listo.</div>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((it) => (
                <div key={it.course_id} className="rounded-2xl bg-white ring-1 ring-gray-100 shadow-sm overflow-hidden">
                  <div className="aspect-[16/9] bg-gray-100">
                    {it.image ? (
                      <img src={it.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-blue-50 to-gray-50" />
                    )}
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-gray-900 dark:text-gray-100 font-extrabold tracking-tight truncate">{it.name}</div>
                        <div className="mt-1 text-sm text-gray-600 dark:text-gray-300 truncate">
                          {(it.teacher_name || it.teacher_lastname)
                            ? `${it.teacher_name || ""} ${it.teacher_lastname || ""}`.trim()
                            : ""}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-gray-500">Precio</div>
                        <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">
                          {Number(it.price || 0) <= 0 ? "Gratis" : money(Number(it.price || 0))}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end">
                      <button
                        className="px-3 py-2 rounded-xl bg-white text-red-700 font-extrabold ring-1 ring-red-200 hover:bg-red-50"
                        onClick={() => onRemove(it.course_id)}
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-950">
          {footer}
        </div>
      </aside>
    </>
  );
}

