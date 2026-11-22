"use client";

import { UserPlus } from "lucide-react";
import Link from "next/link";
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
      className="flex h-10 items-center justify-center gap-3 border-gray-6 border-b bg-gray-3 px-4 text-13 text-gray-12"
    >
      <span className="truncate">
        <span className="hidden sm:inline">You are viewing a </span>
        <span className="sm:hidden">A </span>
        <strong className="font-medium">read-only demo</strong>
        <span className="hidden sm:inline">.</span>
      </span>
      <Button asChild variant="primary" size="sm">
        <Link href="/login?mode=signup">Create your free account</Link>
      </Button>
      <Button asChild variant="ghost" size="sm">
        <a href="/demo/exit">Exit demo</a>
      </Button>
    </aside>
  );
}

/** Replaces the user menu in the nav while in the demo. */
export function DemoAccountButton() {
  return (
    <Button asChild variant="primary" size="sm" className="lg:flex-1">
      <Link href="/login?mode=signup" aria-label="Create account">
        <UserPlus strokeWidth={1.5} />
        <span className="hidden lg:inline">Create account</span>
      </Link>
    </Button>
  );
}
