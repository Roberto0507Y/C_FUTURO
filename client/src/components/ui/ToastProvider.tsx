import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

type ToastVariant = "success" | "error" | "info";

type ToastItem = {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
};

type ToastInput = Omit<ToastItem, "id">;

type ToastCtx = {
  toast: (t: ToastInput) => void;
};

const Ctx = createContext<ToastCtx | null>(null);

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function variantStyles(v: ToastVariant) {
  if (v === "success") return "bg-green-50 text-green-900 ring-green-100";
  if (v === "error") return "bg-red-50 text-red-900 ring-red-100";
  return "bg-blue-50 text-blue-900 ring-blue-100";
}

function ToastViewport({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: string) => void }) {
  return (
    <div className="fixed right-4 top-4 z-[60] w-[92vw] max-w-sm space-y-3">
      {items.map((t) => (
        <div
          key={t.id}
          className={classNames(
            "rounded-2xl shadow-lg ring-1 p-4",
            "backdrop-blur bg-white/85",
            variantStyles(t.variant)
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-extrabold truncate">{t.title}</div>
              {t.description && <div className="mt-1 text-xs opacity-90 leading-relaxed">{t.description}</div>}
            </div>
            <button
              className="shrink-0 p-1 rounded-lg hover:bg-black/5"
              onClick={() => onDismiss(t.id)}
              aria-label="Cerrar"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    const t = timers.current.get(id);
    if (t) window.clearTimeout(t);
    timers.current.delete(id);
    setItems((xs) => xs.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const next: ToastItem = { id, ...input };
      setItems((xs) => [next, ...xs].slice(0, 4));
      const t = window.setTimeout(() => dismiss(id), input.variant === "error" ? 6000 : 4000);
      timers.current.set(id, t);
    },
    [dismiss]
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <ToastViewport items={items} onDismiss={dismiss} />
    </Ctx.Provider>
  );
}

export function useToast() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useToast debe usarse dentro de <ToastProvider>");
  return v;
}
