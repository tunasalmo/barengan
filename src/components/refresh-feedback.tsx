"use client";

import { useCallback, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

export function useRefreshTransition() {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const refresh = useCallback(() => {
    startTransition(() => router.refresh());
  }, [router, startTransition]);

  return { isRefreshing, refresh };
}

export function RefreshButton({
  isRefreshing,
  loadingText = "Memperbarui…",
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps & {
  isRefreshing: boolean;
  loadingText?: string;
  children: ReactNode;
}) {
  return (
    <Button
      {...props}
      type={type}
      disabled={disabled || isRefreshing}
      aria-busy={isRefreshing}
    >
      {isRefreshing ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {isRefreshing ? loadingText : children}
    </Button>
  );
}
