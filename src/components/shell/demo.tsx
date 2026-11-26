"use client";

import { UserPlus } from "lucide-react";
import { createContext, useContext } from "react";
import { Button } from "@/components/ui/button";

const DemoContext = createContext(false);

/**
 * True while the visitor is in the read-only demo. For disabling controls and
 * hiding account/billing affordances only: never branch data on it (the server
 * and the database already refuse demo writes).
 */
export const useDemo = () => useContext(DemoContext);

export function DemoProvider({ demo, children }: { demo: boolean; children: React.ReactNode }) {
  return <DemoContext.Provider value={demo}>{children}</DemoContext.Provider>;
}

/** The strip at the top of every app page while in the demo. */
export function DemoBanner() {
  return (
    <aside
      aria-label="Demo notice"
      className="flex h-8 items-center justify-center gap-3 border-danger/30 border-b bg-danger-subtle px-4 text-13 text-danger"
    >
      <span className="truncate">
        <strong className="font-semibold">Read-only demo</strong>
        <span className="hidden sm:inline">: changes are turned off.</span>
      </span>
      <Button asChild variant="primary" size="sm">
        <a href="/demo/exit?to=signup">Create your free account</a>
      </Button>
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="text-danger hover:bg-danger/10 hover:text-danger"
      >
        <a href="/demo/exit">Exit demo</a>
      </Button>
    </aside>
  );
}

/**
 * Replaces the user menu in the nav while in the demo. `labelled`: the phone drawer's variant,
 * full width with its label at every size.
 */
export function DemoAccountButton({ labelled = false }: { labelled?: boolean }) {
  if (labelled)
    return (
      <Button asChild variant="primary" className="h-10 w-full">
        <a href="/demo/exit?to=signup">
          <UserPlus strokeWidth={1.5} />
          Create account
        </a>
      </Button>
    );
  return (
    <Button asChild variant="primary" size="sm" className="rail-wide:flex-1">
      <a href="/demo/exit?to=signup" aria-label="Create account">
        <UserPlus strokeWidth={1.5} />
        <span className="hidden rail-wide:inline">Create account</span>
      </a>
    </Button>
  );
}
