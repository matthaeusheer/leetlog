/**
 * When the row being logged is left (docs/specs/tracker-flow-grill.md), as plain event handlers so
 * it can be tested without a browser; `use-draft-row.ts` attaches them to the window.
 *
 * Ctrl/Cmd+Enter is Done; Esc, unless something used it first, and using another control leave the
 * row. Switching tabs, scrolling, clicking empty space, the not-saved bar and the Retry of another
 * row do not. Every callback names its row, so a late one cannot end the next row.
 */

/**
 * Pickers, editors, menus and the sheet: they belong to whatever opened them. `data-overlay` marks
 * one that is not a Radix popper (the Log attempt field).
 */
const OVERLAY =
  '[data-radix-popper-content-wrapper], [role="dialog"], [role="alertdialog"], [data-overlay]';
const CONTROL =
  'a[href], button, input, textarea, select, summary, [role="menuitem"], [role="option"]';
/** Controls that are about saving rows, not about doing something else. */
const KEEPS = "[data-keeps-draft]";

type Node = {
  matches: (selector: string) => boolean;
  getAttribute: (name: string) => string | null;
};
export type GuardEvent = {
  composedPath: () => EventTarget[];
  defaultPrevented: boolean;
  preventDefault: () => void;
  key?: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
};

const nodes = (event: GuardEvent) =>
  event.composedPath().filter((node): node is EventTarget & Node => "matches" in node);

export function createDraftRowGuard({
  attemptId,
  problemId,
  onDone,
  onEscape,
  onLeave,
  defer,
}: {
  attemptId: string;
  problemId: string;
  onDone: (attemptId: string) => void;
  onEscape: (attemptId: string) => void;
  onLeave: (attemptId: string) => void;
  /** Runs a task after the current event has been delivered; returns a cancel. */
  defer: (task: () => void) => () => void;
}) {
  // The whole Problem counts as its row: its topic or difficulty may need filling in as well.
  const own = `[data-problem="${problemId}"]`;
  const within = (event: GuardEvent, selector: string) =>
    nodes(event).some((node) => node.matches(selector));
  const otherControl = (event: GuardEvent) => {
    if (within(event, own) || within(event, OVERLAY) || within(event, KEEPS)) return null;
    return nodes(event).find((node) => node.matches(CONTROL)) ?? null;
  };

  let pointer = false;
  let pressed: Node | null = null;
  let cancels: (() => void)[] = [];
  const leave = () => onLeave(attemptId);

  return {
    // With a pointer, leaving waits until the click was delivered: the row may go, and what is being
    // clicked must not move away under the pointer. The press says what is being used: a menu opens
    // on the press, and then the click no longer reaches its button.
    pointerdown(event: GuardEvent) {
      pointer = true;
      pressed = otherControl(event);
    },
    pointerup(event: GuardEvent) {
      const control = pressed;
      pressed = null;
      if (!control) return;
      const opened =
        control.getAttribute("aria-expanded") === "true" ||
        control.getAttribute("data-state") === "open";
      // Released somewhere else: the press was dragged off and nothing was used.
      if (opened || nodes(event).includes(control as EventTarget & Node))
        cancels.push(defer(leave));
    },
    pointercancel() {
      pressed = null;
    },
    /** Assistive technology clicks without a pointer. */
    click(event: GuardEvent) {
      if (otherControl(event)) leave();
    },
    focusin(event: GuardEvent) {
      if (!pointer && otherControl(event)) leave();
    },
    keydown(event: GuardEvent) {
      pointer = false;
      if (event.defaultPrevented || within(event, OVERLAY)) return;
      if (event.key === "Escape") onEscape(attemptId);
      else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onDone(attemptId);
      }
    },
    dispose() {
      for (const cancel of cancels) cancel();
      cancels = [];
    },
  };
}
