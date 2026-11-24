"use client";

import { Search, X } from "lucide-react";
import { type RefObject, useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { Kbd } from "./kbd";

/**
 * Cmd/Ctrl+K focuses (and selects) the page's search field. The browser binding for the same
 * keys (address bar / search) is cancelled, so the shortcut belongs to the page it is pressed on.
 */
export function usePageSearchShortcut(inputRef: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || event.altKey || event.shiftKey) return;
      if (!(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inputRef]);
}

/**
 * Nothing that the user is in the middle of has the focus: nothing at all, or the link that opened
 * this page. A page is usable before it has hydrated, so by now the user may be elsewhere.
 */
function isFocusFree() {
  const active = document.activeElement;
  if (!active || active === document.body) return true;
  return active instanceof HTMLAnchorElement && active.pathname === window.location.pathname;
}

/**
 * Puts the cursor in the search field when the page opens. Only with a mouse: on a touch device
 * the on-screen keyboard would cover the list.
 */
export function useFocusOnOpen(inputRef: RefObject<HTMLInputElement | null>, enabled: boolean) {
  useEffect(() => {
    if (enabled && isFocusFree() && matchMedia("(hover: hover) and (pointer: fine)").matches)
      inputRef.current?.focus({ preventScroll: true });
  }, [inputRef, enabled]);
}

/** Shown after mount only: the server cannot know the platform. */
function useShortcutLabel() {
  const [label, setLabel] = useState<string[]>(["Ctrl", "K"]);
  useEffect(() => {
    if (/mac|iphone|ipad/i.test(navigator.platform)) setLabel(["⌘", "K"]);
  }, []);
  return label;
}

/**
 * The one search field of every list page (Tracker, Templates, Patterns, Graph). It filters in the
 * browser over data the page already has. Esc clears it, then leaves it.
 */
export function PageSearch({
  value,
  onChange,
  inputRef,
  label,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  /** Accessible name, e.g. "Search templates". */
  label: string;
  placeholder: string;
  className?: string;
}) {
  const keys = useShortcutLabel();
  return (
    <label
      className={cn(
        "flex h-8 w-full items-center gap-2 rounded-control border border-gray-6 bg-gray-1 px-2 text-gray-9 transition-colors duration-150 ease-out focus-within:border-accent hover:border-gray-7 sm:w-search",
        className,
      )}
    >
      <Search className="size-4 shrink-0" strokeWidth={1.5} />
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          if (value) onChange("");
          else event.currentTarget.blur();
        }}
        placeholder={placeholder}
        aria-label={label}
        aria-keyshortcuts="Control+K Meta+K"
        autoComplete="off"
        spellCheck={false}
        className="h-full min-w-0 flex-1 bg-transparent text-16 text-gray-12 outline-none placeholder:text-gray-9 sm:text-13"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          className="flex size-4 shrink-0 items-center justify-center text-gray-10 hover:text-gray-12"
        >
          <X className="size-3" strokeWidth={1.5} />
        </button>
      ) : (
        <span aria-hidden="true" data-search-hint className="hidden shrink-0 gap-1 lg:flex">
          {keys.map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </span>
      )}
    </label>
  );
}
