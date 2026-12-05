import { useEffect, useRef, useState } from "react";
import { Calendar, calendarViewOf } from "@/components/ui/date-picker";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";

/**
 * The DatePicker's trigger for the Log panel. Its calendar opens inline (`DateCalendar`), not in a
 * popover: the panel is a small frame, where a popover has no room and lands on the header.
 */
export function DateTrigger({
  label,
  value,
  placeholder = "",
  open,
  onToggle,
}: {
  label: string;
  value: string | null;
  placeholder?: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={cn(
        "flex h-8 w-full min-w-0 items-center rounded-control border bg-gray-1 px-3 text-left text-14 tabular-nums outline-none hover:border-gray-7 focus-visible:border-accent",
        open ? "border-accent" : "border-gray-6",
        value ? "text-gray-12" : "text-gray-9",
      )}
    >
      <span className="sr-only">{label}: </span>
      {value ? formatDate(value) : placeholder}
    </button>
  );
}

/** The open calendar, in the form's flow under its field. Esc closes it (not the panel). */
export function DateCalendar({
  value,
  onPick,
  onClose,
}: {
  value: string | null;
  onPick: (value: string | null) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState(() => calendarViewOf(value));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Esc for the controls inside
    <div
      ref={ref}
      className="animate-fade-in rounded-card border border-gray-6 p-2"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
    >
      <Calendar
        value={value}
        view={view}
        onView={setView}
        onPick={(next) => {
          onPick(next);
          onClose();
        }}
      />
    </div>
  );
}
