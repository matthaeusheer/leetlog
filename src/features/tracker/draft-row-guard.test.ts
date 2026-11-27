import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDraftRowGuard, type GuardEvent } from "./draft-row-guard";

/** Just enough of an element for the guard: what it is, and its attributes. */
type Fake = {
  control?: boolean;
  problem?: string;
  overlay?: boolean;
  keeps?: boolean;
  /** Marked `data-overlay`, as the Log attempt field. */
  field?: boolean;
  attrs?: Record<string, string>;
};
function el(fake: Fake) {
  return {
    matches: (selector: string) =>
      (selector.startsWith("[data-problem=") && selector.includes(`"${fake.problem}"`)) ||
      (selector.includes("data-radix-popper-content-wrapper") && Boolean(fake.overlay)) ||
      (selector.includes("a[href]") && Boolean(fake.control)) ||
      (selector === "[data-keeps-draft]" && Boolean(fake.keeps)) ||
      (selector.split(", ").includes("[data-overlay]") && Boolean(fake.field)),
    getAttribute: (name: string) => fake.attrs?.[name] ?? null,
  };
}
const event = (path: object[], extra: Partial<GuardEvent> = {}): GuardEvent => ({
  composedPath: () => path as EventTarget[],
  defaultPrevented: false,
  preventDefault: vi.fn(),
  ...extra,
});

const ownRow = el({ problem: "p1" });
const ownButton = el({ control: true });
const otherButton = el({ control: true });
const otherRow = el({ problem: "p2" });
const menuTrigger = el({ control: true, attrs: { "aria-expanded": "false" } });
const overlay = el({ overlay: true });
const field = el({ field: true });
const page = el({});

let leave: ReturnType<typeof vi.fn<(id: string) => void>>;
let done: ReturnType<typeof vi.fn<(id: string) => void>>;
let esc: ReturnType<typeof vi.fn<(id: string) => void>>;
let deferred: (() => void)[];
let guard: ReturnType<typeof createDraftRowGuard>;

beforeEach(() => {
  leave = vi.fn();
  done = vi.fn();
  esc = vi.fn();
  deferred = [];
  guard = createDraftRowGuard({
    attemptId: "a1",
    problemId: "p1",
    onLeave: leave,
    onDone: done,
    onEscape: esc,
    defer: (task) => {
      deferred.push(task);
      return () => {
        deferred = deferred.filter((item) => item !== task);
      };
    },
  });
});
const flush = () => {
  for (const task of deferred.splice(0)) task();
};
const press = (down: object[], up: object[] = down) => {
  guard.pointerdown(event(down));
  guard.pointerup(event(up));
};

describe("clicking", () => {
  it("another control leaves this row, after the click", () => {
    press([otherButton, otherRow, page]);
    expect(leave).not.toHaveBeenCalled();
    flush();
    expect(leave).toHaveBeenCalledWith("a1");
  });

  it("a control in the row, in an overlay, or empty space does not", () => {
    press([ownButton, ownRow, page]);
    press([el({ control: true }), overlay, page]);
    press([page]);
    flush();
    expect(leave).not.toHaveBeenCalled();
  });

  it("the not-saved bar or another row's Retry does not", () => {
    press([el({ control: true }), el({ keeps: true }), page]);
    press([el({ control: true, keeps: true }), otherRow, page]);
    flush();
    expect(leave).not.toHaveBeenCalled();
  });

  it("a menu that opened on the press leaves although the click never reaches it", () => {
    guard.pointerdown(event([menuTrigger, page]));
    menuTrigger.getAttribute = (name) => (name === "aria-expanded" ? "true" : null);
    guard.pointerup(event([page]));
    flush();
    expect(leave).toHaveBeenCalledOnce();
  });

  it("does not leave when the press is dragged off the control", () => {
    press([otherButton, page], [page]);
    guard.pointerdown(event([otherButton, page]));
    guard.pointercancel();
    guard.pointerup(event([otherButton, page]));
    flush();
    expect(leave).not.toHaveBeenCalled();
  });

  it("forgets a pending leave when the guard goes (another row is being logged)", () => {
    press([otherButton, page]);
    guard.dispose();
    flush();
    expect(leave).not.toHaveBeenCalled();
  });
});

describe("keyboard", () => {
  it("leaves when another control gets the focus by keyboard, not by a press", () => {
    guard.pointerdown(event([otherButton, page]));
    guard.focusin(event([otherButton, page]));
    expect(leave).not.toHaveBeenCalled();
    guard.keydown(event([page], { key: "Tab" }));
    guard.focusin(event([otherButton, page]));
    expect(leave).toHaveBeenCalledWith("a1");
  });

  it("the Log attempt field taking the focus by keyboard (`/`) does not leave", () => {
    guard.keydown(event([page], { key: "/" }));
    guard.focusin(event([el({ control: true }), field, page]));
    guard.keydown(event([el({}), field], { key: "Escape" }));
    press([el({ control: true }), field, page]);
    flush();
    expect(leave).not.toHaveBeenCalled();
    expect(esc).not.toHaveBeenCalled();
  });

  it("Esc and Ctrl/Cmd+Enter act on this row unless something else used them", () => {
    guard.keydown(event([ownButton, ownRow], { key: "Escape" }));
    expect(esc).toHaveBeenCalledWith("a1");
    guard.keydown(event([ownButton, ownRow], { key: "Escape", defaultPrevented: true }));
    guard.keydown(event([el({}), overlay], { key: "Escape" }));
    expect(esc).toHaveBeenCalledOnce();
    const enter = event([ownButton, ownRow], { key: "Enter", ctrlKey: true });
    guard.keydown(enter);
    guard.keydown(event([ownButton, ownRow], { key: "Enter", metaKey: true }));
    guard.keydown(event([ownButton, ownRow], { key: "Enter" }));
    expect(done).toHaveBeenCalledTimes(2);
    expect(enter.preventDefault).toHaveBeenCalled();
  });

  it("a click without a pointer (assistive technology) on another control leaves", () => {
    guard.click(event([otherButton, page]));
    guard.click(event([ownButton, ownRow]));
    expect(leave).toHaveBeenCalledOnce();
  });
});
