"use client";

import { AlertDialog as A } from "radix-ui";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Button } from "./button";

type ConfirmOptions = { title: string; description?: string; confirmLabel?: string };
const Ctx = createContext<(options: ConfirmOptions) => Promise<boolean>>(async () => false);

/** `const confirm = useConfirm(); if (await confirm({ title })) …` */
export const useConfirm = () => useContext(Ctx);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<(value: boolean) => void>(() => {});

  const confirm = useCallback((next: ConfirmOptions) => {
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (value: boolean) => {
    resolver.current(value);
    setOptions(null);
  };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <A.Root open={options !== null} onOpenChange={(open) => !open && close(false)}>
        <A.Portal>
          <A.Overlay className="fixed inset-0 z-50 animate-fade-in bg-inverse/20 dark:bg-canvas/60" />
          <A.Content className="fixed top-16 left-1/2 z-50 flex w-full max-w-dialog -translate-x-1/2 animate-pop-in flex-col gap-3 rounded-card bg-canvas p-4 shadow-popover">
            <A.Title className="font-medium text-14">{options?.title}</A.Title>
            <A.Description className="text-13 text-fg-muted">
              {options?.description ?? "This cannot be undone."}
            </A.Description>
            <div className="flex justify-end gap-2 pt-2">
              <A.Cancel asChild>
                <Button variant="ghost">Cancel</Button>
              </A.Cancel>
              <A.Action asChild>
                <Button variant="primary" onClick={() => close(true)}>
                  {options?.confirmLabel ?? "Delete"}
                </Button>
              </A.Action>
            </div>
          </A.Content>
        </A.Portal>
      </A.Root>
    </Ctx.Provider>
  );
}
