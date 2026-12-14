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
  const [view, setView] = useState(() => calendarViewOf(value));
  const today = todayIso();
  const isDue = dueHighlight && value !== null && value <= today;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setView(calendarViewOf(value));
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
            "h-8 w-full rounded-control border border-line bg-canvas px-2 hover:border-line-strong focus-visible:border-accent",
          variant === "cell" && "h-full w-full px-2",
          value ? "text-fg" : "text-fg-faint",
          isDue && "font-medium text-warning",
          className,
        )}
      >
        {ariaLabel ? <span className="sr-only">{ariaLabel}: </span> : null}
        {value ? format(value) : placeholder}
      </PopoverTrigger>
      <PopoverContent className="w-popover p-2">
        <Calendar
          value={value}
          view={view}
          onView={setView}
          onPick={(next) => {
            onChange(next);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/** The month a Calendar shows. */
export type CalendarView = { year: number; month: number };

export const calendarViewOf = (value: string | null): CalendarView => {
  const date = parseIsoDate(value ?? todayIso());
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
};

/**
 * The month grid with Today and Clear: the DatePicker's popover, or inline where a popover has no
 * room (the Extension's Log panel). `onPick`: a day, Today, or null for Clear.
 */
export function Calendar({
  value,
  view,
  onView,
  onPick,
}: {
  value: string | null;
  view: CalendarView;
  onView: (update: (view: CalendarView) => CalendarView) => void;
  onPick: (value: string | null) => void;
}) {
  const today = todayIso();
  return (
    <>
      <div className="flex items-center justify-between pb-2">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous month"
          onClick={() =>
            onView(({ year, month }) =>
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
            onView(({ year, month }) =>
              month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 },
            )
          }
        >
          <ChevronRight strokeWidth={1.5} />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-px text-center">
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-1 text-12 text-fg-subtle">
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
              onClick={() => onPick(iso)}
              className={cn(
                "h-8 rounded-control text-13 tabular-nums hover:bg-element-hover",
                inMonth ? "text-fg" : "text-fg-faint",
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
        <Button size="sm" variant="ghost" onClick={() => onPick(today)}>
          Today
        </Button>
        {value ? (
          <Button size="sm" variant="ghost" onClick={() => onPick(null)}>
            Clear
          </Button>
        ) : null}
      </div>
    </>
  );
}
