"use client";

import { Command as C } from "cmdk";
import { Moon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog as D } from "radix-ui";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { NAV_ITEMS } from "./nav-items";

type PaletteContext = { open: () => void };
const Ctx = createContext<PaletteContext>({ open: () => {} });
export const useCommandPalette = () => useContext(Ctx);

export function CommandPaletteProvider({
  children,
  searchSlot,
}: {
  children: React.ReactNode;
  /** Rendered inside the list; receives the query. */
  searchSlot?: (query: string, close: () => void) => React.ReactNode;
}) {
  const [isOpen, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);
  const value = useMemo(() => ({ open: () => setOpen(true) }), []);

  return (
    <Ctx.Provider value={value}>
      {children}
      <D.Root open={isOpen} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 animate-fade-in bg-gray-12/20 dark:bg-gray-1/60" />
          <D.Content className="fixed top-16 left-1/2 z-50 w-full max-w-palette -translate-x-1/2 animate-pop-in overflow-hidden rounded-card bg-gray-1 shadow-popover">
            <D.Title className="sr-only">Command palette</D.Title>
            <D.Description className="sr-only">Search everything or jump to a view</D.Description>
            <C shouldFilter={false} loop className="flex flex-col">
              <div className="[&>div]:h-12 [&>div]:px-4 [&_input]:text-14">
                <CommandInput
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Search problems, templates, patterns, code…"
                />
              </div>
              <CommandList className="max-h-sheet">
                {searchSlot?.(query, close)}
                <NavCommands
                  query={query}
                  onRun={(href) => {
                    close();
                    router.push(href);
                  }}
                  close={close}
                />
              </CommandList>
              <div className="flex h-8 items-center gap-3 border-gray-6 border-t px-4 text-12 text-gray-10">
                <span className="flex items-center gap-1">
                  <Kbd>↑</Kbd>
                  <Kbd>↓</Kbd> navigate
                </span>
                <span className="flex items-center gap-1">
                  <Kbd>↵</Kbd> open
                </span>
                <span className="flex items-center gap-1">
                  <Kbd>esc</Kbd> close
                </span>
              </div>
            </C>
          </D.Content>
        </D.Portal>
      </D.Root>
    </Ctx.Provider>
  );
}

function NavCommands({
  query,
  onRun,
  close,
}: {
  query: string;
  onRun: (href: string) => void;
  close: () => void;
}) {
  const needle = query.trim().toLowerCase();
  const items = NAV_ITEMS.filter(
    (item) => !needle || `go to ${item.label}`.toLowerCase().includes(needle),
  );
  const showTheme = !needle || "toggle theme dark light".includes(needle);
  if (!items.length && !showTheme) return needle ? null : <CommandEmpty>No results</CommandEmpty>;
  return (
    <CommandGroup heading="Navigation">
      {items.map((item) => (
        <CommandItem key={item.href} value={`nav:${item.href}`} onSelect={() => onRun(item.href)}>
          <item.icon strokeWidth={1.5} />
          Go to {item.label}
          <span className="ml-auto flex gap-1">
            <Kbd>g</Kbd>
            <Kbd>{item.key}</Kbd>
          </span>
        </CommandItem>
      ))}
      {showTheme ? (
        <CommandItem
          value="cmd:theme"
          onSelect={() => {
            const dark = !document.documentElement.classList.contains("dark");
            document.documentElement.classList.toggle("dark", dark);
            try {
              localStorage.setItem("leetlog-theme", dark ? "dark" : "light");
            } catch {}
            close();
          }}
        >
          <Moon strokeWidth={1.5} />
          Toggle theme
        </CommandItem>
      ) : null}
    </CommandGroup>
  );
}
