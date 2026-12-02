"use client";
import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "@/components/ui/button";

interface SubmitButtonProps extends ButtonProps {
  loading?: boolean;
  loadingText?: string;
}

export function SubmitButton({
  children,
  disabled,
  loading = false,
  loadingText = "Memproses…",
  ...props
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  const isPending = pending || loading;
  return (
    <Button type="submit" disabled={isPending || disabled} aria-busy={isPending} className="w-full" {...props}>
      {isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {isPending ? loadingText : children}
    </Button>
  );
}