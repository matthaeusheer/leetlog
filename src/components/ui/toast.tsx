"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { cn } from "@/lib/cn";

type Toast = { id: number; message: string; tone: "neutral" | "danger" };
type ToastApi = { notify: (message: string, tone?: Toast["tone"]) => void };

const Ctx = createContext<ToastApi>({ notify: () => {} });
export const useToast = () => useContext(Ctx);

/** Minimal bottom-left toasts for save errors and confirmations. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notify = useCallback((message: string, tone: Toast["tone"] = "neutral") => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list, { id, message, tone }]);
    setTimeout(() => setToasts((list) => list.filter((toast) => toast.id !== id)), 4000);
  }, []);
  const api = useMemo(() => ({ notify }), [notify]);
  return (
    <Ctx.Provider value={api}>
      {children}
      <div aria-live="polite" className="fixed bottom-4 left-4 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <output
            key={toast.id}
            className={cn(
              "animate-pop-in rounded-card bg-gray-1 px-3 py-2 text-13 shadow-popover",
              toast.tone === "danger" ? "text-red-fg" : "text-gray-12",
            )}
          >
            {toast.message}
          </output>
        ))}
      </div>
    </Ctx.Provider>
  );
}
