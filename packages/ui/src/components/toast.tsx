import { createContext, use, useCallback, useRef, useState, type ReactNode } from "react";
import { cn } from "../cn";

export interface ToastOptions {
  message: ReactNode;
  /** One follow-up action, e.g. "Undo". */
  action?: { label: string; onAction: () => void };
  tone?: "default" | "danger";
  /** Milliseconds before it disappears (default 6s). */
  duration?: number;
}

interface ActiveToast extends ToastOptions {
  id: number;
}

const ToastContext = createContext<(toast: ToastOptions) => void>(() => {});

/** Shows a toast at the bottom of the page. Must be used inside <ToastProvider>. */
export function useToast(): (toast: ToastOptions) => void {
  return use(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (toast: ToastOptions) => {
      const id = ++nextId.current;
      // Keep at most three on screen; the newest is at the bottom.
      setToasts((list) => [...list.slice(-2), { ...toast, id }]);
      setTimeout(() => dismiss(id), toast.duration ?? 6000);
    },
    [dismiss],
  );

  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "pointer-events-auto flex max-w-[min(100%,30rem)] animate-toast-in items-center gap-3 rounded-xl border border-line bg-surface py-2 pr-2 pl-4 text-body text-ink shadow-pop",
              toast.tone === "danger" && "border-danger/40 bg-danger-soft text-danger-ink",
            )}
          >
            <span className="min-w-0 flex-1">{toast.message}</span>
            {toast.action ? (
              <button
                type="button"
                className="h-8 shrink-0 rounded-lg px-3 text-meta font-bold text-accent-ink hover:bg-accent-soft"
                onClick={() => {
                  toast.action?.onAction();
                  dismiss(toast.id);
                }}
              >
                {toast.action.label}
              </button>
            ) : (
              <span className="w-2" />
            )}
          </div>
        ))}
      </div>
    </ToastContext>
  );
}
