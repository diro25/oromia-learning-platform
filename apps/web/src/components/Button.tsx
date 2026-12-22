// apps/web/src/components/ui/Button.tsx
import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
}

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  const base =
    "min-h-[48px] cursor-pointer rounded-[10px] px-5 py-2.5 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-brand/40";
  const styles =
    variant === "primary"
      ? "bg-brand text-white hover:bg-brand-hover"
      : "bg-brand-soft text-brand hover:bg-emerald-100";
  return <button className={`${base} ${styles} ${className}`} {...props} />;
}