// apps/web/src/components/ui/Card.tsx
import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[12px] border border-slate-200 bg-white p-6 shadow-sm ${className}`}>
      {children}
    </div>
  );
}