import { useEffect } from "react";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M2.875 5.75h1.917m0 0h15.333m-15.333 0v13.417a1.917 1.917 0 0 0 1.916 1.916h9.584a1.917 1.917 0 0 0 1.916-1.916V5.75m-10.541 0V3.833a1.917 1.917 0 0 1 1.916-1.916h3.834a1.917 1.917 0 0 1 1.916 1.916V5.75m-5.75 4.792v5.75m3.834-5.75v5.75"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function InfoIcon({ className }: { className?: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M12 10.25v6.25"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M12 7.5h.01"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  danger,
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const isDanger = !!danger;

  return (
    <div className="fixed inset-0 z-[70]">
      <button
        type="button"
        aria-label="Cerrar"
        className="absolute inset-0 bg-black/35"
        onClick={() => {
          if (loading) return;
          onClose();
        }}
      />

      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          className="flex flex-col items-center bg-white shadow-md rounded-2xl py-7 px-6 w-full max-w-md border border-gray-200 dark:bg-slate-900 dark:border-white/10"
        >
          <div
            className={classNames(
              "flex items-center justify-center p-4 rounded-full",
              isDanger
                ? "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300"
                : "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300"
            )}
          >
            {isDanger ? <TrashIcon className="text-current" /> : <InfoIcon className="text-current" />}
          </div>

          <h2 className="text-gray-900 font-extrabold mt-4 text-xl text-center tracking-tight dark:text-gray-100">
            {title}
          </h2>
          {description ? (
            <p className="text-sm text-gray-600 mt-2 text-center leading-relaxed dark:text-gray-300">{description}</p>
          ) : null}

          <div className="flex items-center justify-center gap-3 mt-6 w-full">
            <button
              type="button"
              className="w-full h-10 rounded-xl border border-gray-300 bg-white text-gray-700 font-extrabold text-sm hover:bg-gray-50 active:scale-[0.99] transition disabled:opacity-60 dark:bg-slate-800 dark:border-white/10 dark:text-gray-200 dark:hover:bg-slate-700"
              onClick={() => {
                if (loading) return;
                onClose();
              }}
              disabled={loading}
            >
              {cancelText}
            </button>
            <button
              type="button"
              className={classNames(
                "w-full h-10 rounded-xl text-white font-extrabold text-sm active:scale-[0.99] transition disabled:opacity-60",
                isDanger ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"
              )}
              onClick={onConfirm}
              disabled={loading}
            >
              {loading ? "Procesando..." : confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
