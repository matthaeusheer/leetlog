"use client";

import { ListFilter, X } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageSearch, useFocusOnOpen, usePageSearchShortcut } from "@/components/ui/page-search";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";

/** One filter a page offers: its pill and the editor in the pill's popover. */
export type FilterFieldView<F extends string = string> = {
  id: F;
  label: string;
  /** Has a value, so its pill stays after the editor closes. */
  active: boolean;
  /** "is", "is any of", "in": reads between the label and the value. */
  connector: string;
  /** The value as shown on the pill ("Trees, Graphs", "3 selected"). */
  summary: string;
  editor: ReactNode;
};

type Props<F extends string> = {
  search: {
    value: string;
    onChange: (value: string) => void;
    /** Accessible name, e.g. "Search templates". */
    label: string;
    placeholder: string;
    /** Focus the search when the page opens (with a mouse only). */
    focusOnOpen?: boolean;
  };
  fields: FilterFieldView<F>[];
  /** Field whose editor is open. */
  editing: F | null;
  onEditingChange: (field: F | null) => void;
  /** Fields shown as pills even while still empty (just added). */
  pending: F[];
  onPendingChange: (fields: F[]) => void;
  onRemove: (field: F) => void;
  onClear: () => void;
  /** e.g. "8 of 19", shown only while filtering. */
  summary: string | null;
  /** The page's own control after the Filter button (the Tracker's sort). */
  extra?: ReactNode;
  className?: string;
};

/**
 * The one filter design of the app (Tracker, Templates, Patterns, Graph): a search field
 * (Cmd/Ctrl+K), "Field is value" pills that open an editor, a Filter menu to add one, Clear,
 * and a count while filtering.
 */
export function FilterBar<F extends string>({
  search,
  fields,
  editing,
  onEditingChange,
  pending,
  onPendingChange,
  onRemove,
  onClear,
  summary,
  extra,
  className,
}: Props<F>) {
  const inputRef = useRef<HTMLInputElement>(null);
  usePageSearchShortcut(inputRef);
  useFocusOnOpen(inputRef, search.focusOnOpen ?? false);

  const shown = fields.filter((field) => field.active || pending.includes(field.id));
  const available = fields.filter((field) => !shown.includes(field));
  const anything = shown.length > 0 || search.value !== "";

  return (
    <div
      data-filter-bar
      className={cn("flex min-h-12 flex-wrap items-center gap-2 px-4 py-2", className)}
    >
      <PageSearch
        value={search.value}
        onChange={search.onChange}
        inputRef={inputRef}
        label={search.label}
        placeholder={search.placeholder}
      />

      {shown.map((field) => (
        <div
          key={field.id}
          className="flex h-6 items-stretch overflow-hidden rounded-control border border-gray-6 text-12"
        >
          <span className="flex items-center bg-gray-2 px-2 text-gray-11">{field.label}</span>
          <span className="flex items-center border-gray-6 border-l px-2 text-gray-10">
            {field.connector}
          </span>
          <Popover
            open={editing === field.id}
            onOpenChange={(open) => {
              onEditingChange(open ? field.id : null);
              if (!open && !field.active) onRemove(field.id);
            }}
          >
            <PopoverTrigger className="flex max-w-col-lg items-center truncate border-gray-6 border-l px-2 font-medium text-gray-12 hover:bg-gray-3">
              {field.summary}
            </PopoverTrigger>
            <PopoverContent className="w-popover p-0">{field.editor}</PopoverContent>
          </Popover>
          <button
            type="button"
            aria-label={`Remove ${field.label} filter`}
            onClick={() => onRemove(field.id)}
            className="flex items-center border-gray-6 border-l px-1 text-gray-10 hover:bg-gray-3 hover:text-gray-12"
          >
            <X className="size-3" strokeWidth={1.5} />
          </button>
        </div>
      ))}

      {/* Also without a Filter button (every field in use): the page's own control keeps it. */}
      {available.length || extra ? (
        <span
          aria-hidden="true"
          data-filter-divider
          className="mx-1 hidden h-4 w-px bg-gray-6 sm:block"
        />
      ) : null}

      {available.length ? (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm">
                <ListFilter strokeWidth={1.5} />
                Filter
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              // Focus goes to the new filter's editor, not back to this button.
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              {available.map((field) => (
                <DropdownMenuItem
                  key={field.id}
                  onSelect={() => {
                    onPendingChange([...pending, field.id]);
                    // Open after the menu has closed and the pill exists.
                    setTimeout(() => onEditingChange(field.id), 0);
                  }}
                >
                  {field.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      ) : null}

      {extra}

      {anything ? (
        <Button variant="ghost" size="sm" onClick={onClear}>
          Clear
        </Button>
      ) : null}

      {summary ? (
        <span className="ml-auto text-12 text-gray-10 tabular-nums">{summary}</span>
      ) : null}
    </div>
  );
}
