"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  forwardRef,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

type RefreshContextValue = {
  isRefreshing: boolean;
  refresh: (successMessage?: string | null) => void;
};

const RefreshContext = createContext<RefreshContextValue | null>(null);

export function RefreshFeedbackProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const messageRef = useRef<string | null>(null);
  const wasRefreshingRef = useRef(false);
  const toastIdRef = useRef(0);

  const refresh = useCallback((successMessage: string | null = "Perubahan berhasil dilakukan.") => {
    if (successMessage) messageRef.current = successMessage;
    startTransition(() => router.refresh());
  }, [router, startTransition]);

  useEffect(() => {
    if (isRefreshing) {
      wasRefreshingRef.current = true;
      return;
    }

    if (wasRefreshingRef.current) {
      wasRefreshingRef.current = false;
      const message = messageRef.current;
      messageRef.current = null;
      if (message) setToast({ id: ++toastIdRef.current, message });
    }
  }, [isRefreshing]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => current?.id === toast.id ? null : current);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const contextValue = useMemo(() => ({ isRefreshing, refresh }), [isRefreshing, refresh]);

  return (
    <RefreshContext.Provider value={contextValue}>
      {children}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="fixed inset-x-4 bottom-4 z-[100] flex items-center gap-2 rounded-xl border border-primary/20 bg-surface px-4 py-3 text-sm font-medium text-ink shadow-pop sm:inset-x-auto sm:right-6 sm:max-w-sm"
        >
          <CheckCircle2 className="size-4 shrink-0 text-primary-dark" aria-hidden />
          <span className="min-w-0 flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="rounded-md p-1 text-ink-soft hover:bg-background hover:text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : null}
    </RefreshContext.Provider>
  );
}

export function useRefreshTransition() {
  const context = useContext(RefreshContext);
  if (!context) {
    throw new Error("useRefreshTransition harus digunakan di dalam RefreshFeedbackProvider.");
  }
  return context;
}

export const RefreshButton = forwardRef<
  HTMLButtonElement,
  ButtonProps & {
    isRefreshing: boolean;
    loadingText?: string;
    children: ReactNode;
  }
>(function RefreshButton({
  isRefreshing,
  loadingText = "Memperbarui…",
  children,
  disabled,
  type = "button",
  ...props
}, ref) {
  return (
    <Button
      {...props}
      ref={ref}
      type={type}
      disabled={disabled || isRefreshing}
      aria-busy={isRefreshing}
    >
      {isRefreshing ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {isRefreshing ? loadingText : children}
    </Button>
  );
});
RefreshButton.displayName = "RefreshButton";
