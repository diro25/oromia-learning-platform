// apps/web/src/components/ui/Input.tsx
import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  id: string;
}

export function Input({ label, id, className = "", ...props }: InputProps) {
  return (
    <label htmlFor={id} className="block space-y-1.5">
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      <input
        id={id}
        className={`min-h-[44px] w-full rounded-[10px] border border-slate-300 bg-white px-3.5 py-2 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 ${className}`}
        {...props}
      />
    </label>
  );
}