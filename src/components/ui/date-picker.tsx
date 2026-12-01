"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { formatDate, parseIsoDate, todayIso, toIsoDate } from "@/lib/dates";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { Button } from "./button";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function monthGrid(year: number, month: number) {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + 6) % 7; // Monday first
  const start = Date.UTC(year, month, 1 - offset);
  return Array.from({ length: 42 }, (_, index) => new Date(start + index * 86_400_000));
}

type DatePickerProps = {
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  variant?: "cell" | "field";
  className?: string;
  ariaLabel?: string;
  /** Highlight past dates (due) in the trigger. */
  dueHighlight?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Grid coordinate (`row:col`) for keyboard navigation in tables. */
  cell?: string;
  /** Display format for the trigger (default `DD.MM.YYYY`). */
  format?: (iso: string) => string;
  /** Visible but not editable (read-only demo). */
  disabled?: boolean;
  /** The trigger's tooltip, e.g. the whole date when `format` shortens it. */
  title?: string;
};

/** Compact date picker. Values are ISO `YYYY-MM-DD` strings; display is `DD.MM.YYYY`. */
export function DatePicker({
  value,
  onChange,
  placeholder = "",
  variant = "field",
  className,
  ariaLabel,
  dueHighlight,
  open: openProp,
  onOpenChange,
  cell,
  format = formatDate,
  disabled = false,
  title,
}: DatePickerProps) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const initial = parseIsoDate(value ?? todayIso());
  const [view, setView] = useState({
    year: initial.getUTCFullYear(),
    month: initial.getUTCMonth(),
  });
  const today = todayIso();
  const isDue = dueHighlight && value !== null && value <= today;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          const date = parseIsoDate(value ?? todayIso());
          setView({ year: date.getUTCFullYear(), month: date.getUTCMonth() });
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger
        data-cell={cell}
        disabled={disabled}
        aria-disabled={disabled || undefined}
        title={disabled ? DEMO_DISABLED_HINT : title}
        className={cn(
          disabled && "cursor-not-allowed",
          "flex min-w-0 items-center text-left text-13 tabular-nums outline-none",
          variant === "field" &&
            "h-8 w-full rounded-control border border-gray-6 bg-gray-1 px-2 hover:border-gray-7 focus-visible:border-accent",
          variant === "cell" && "h-full w-full px-2",
          value ? "text-gray-12" : "text-gray-9",
          isDue && "font-medium text-warning",
          className,
        )}
      >
        {ariaLabel ? <span className="sr-only">{ariaLabel}: </span> : null}
        {value ? format(value) : placeholder}
      </PopoverTrigger>
      <PopoverContent className="w-popover p-2">
        <div className="flex items-center justify-between pb-2">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() =>
              setView(({ year, month }) =>
                month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 },
              )
            }
          >
            <ChevronLeft strokeWidth={1.5} />
          </Button>
          <span className="font-medium text-13">
            {new Date(Date.UTC(view.year, view.month, 1)).toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next month"
            onClick={() =>
              setView(({ year, month }) =>
                month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 },
              )
            }
          >
            <ChevronRight strokeWidth={1.5} />
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-px text-center">
          {WEEKDAYS.map((day) => (
            <span key={day} className="py-1 text-12 text-gray-10">
              {day}
            </span>
          ))}
          {monthGrid(view.year, view.month).map((date) => {
            const iso = toIsoDate(date);
            const inMonth = date.getUTCMonth() === view.month;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  onChange(iso);
                  setOpen(false);
                }}
                className={cn(
                  "h-8 rounded-control text-13 tabular-nums hover:bg-gray-4",
                  inMonth ? "text-gray-12" : "text-gray-9",
                  iso === today && "font-semibold text-accent-text",
                  iso === value && "bg-accent text-accent-contrast hover:bg-accent",
                )}
              >
                {date.getUTCDate()}
              </button>
            );
          })}
        </div>
        <div className="flex justify-between pt-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              onChange(today);
              setOpen(false);
            }}
          >
            Today
          </Button>
          {value ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
