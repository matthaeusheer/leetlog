"use client";

import { Check, X } from "lucide-react";
import * as React from "react";
import { buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { fieldClass, Label } from "@/components/ui/input";
import { ProblemName } from "@/components/ui/problem-name";
import { SETUP_CARDS, setupHref } from "@/features/settings/setup-links";
import { cn } from "@/lib/cn";
import { difficultyTint, LOGGED_SOLVE_STATUSES, solveTint } from "@/lib/enums";
import { TINT, tintStyle } from "@/lib/tints";
import { CarouselDots } from "./carousel-dots";
import {
  EXTENSION_LOOP_MS,
  EXTENSION_REPLAY_MS,
  type ExtensionPhase,
  extensionPhaseAt,
} from "./extension-demo";
import { LandingContainer } from "./landing-container";
import { useOnScreen, usePrefersReducedMotion } from "./motion";
import { BrowserFrame } from "./showcase";
import { nextIndex, SHOWCASE_INTERVAL_MS } from "./showcase-data";

/** 1-D DP's hue (docs/design.md). */
const TOPIC_HUE = 280;

/** A generic solution, no site's look: line numbers and plain code. */
const CODE = [
  "class Solution:",
  "    def climbStairs(self, n: int) -> int:",
  "        a, b = 1, 1",
  "        for _ in range(n):",
  "            a, b = b, a + b",
  "        return a",
];

/** Text placeholder bars for the problem statement. */
const STATEMENT = ["w-3/4", "w-full", "w-full", "w-5/6", "w-2/3", "w-full", "w-3/4", "w-1/2"];

/** The carousel's slides; the log slide stays one full play, the import slide a Showcase turn. */
const SLIDES = [
  { id: "log", label: "Log panel", ms: EXTENSION_LOOP_MS },
  { id: "import", label: "Import page", ms: SHOWCASE_INTERVAL_MS },
] as const;

const DESCRIPTION = {
  log: "A problem page where a submission is Accepted. The leetlog.dev Log panel opens at the top right, filled in: 70 Climbing Stairs, Easy, 1-D DP, today, 12 minutes, Solved? Yes, no Redo date, the Reflection empty, and Save.",
  import:
    "LeetLog's Import page: problems read from LeetCode and NeetCode, each with its attempt dates and all selected, and the button Import 7 Problems · 12 Attempts.",
};

/** The default Topics' hues (supabase/migrations/20261120000000_schema.sql). */
const HUE = { arrays: 25, window: 55, stack: 70, tries: 165, intervals: 330, dp: TOPIC_HUE };

/** The Import page in small: [number, name, difficulty, Topic, hue, days ("!": not solved)]. */
const IMPORT_ROWS = [
  [70, "Climbing Stairs", "Easy", "1-D DP", HUE.dp, ["Nov 12"]],
  [49, "Group Anagrams", "Medium", "Arrays & Hashing", HUE.arrays, ["Nov 18", "Aug 9", "Aug 6!"]],
  [
    3,
    "Longest Substring Without Repeating Characters",
    "Medium",
    "Sliding Window",
    HUE.window,
    ["Aug 21", "Aug 20!"],
  ],
  [212, "Word Search II", "Hard", "Tries", HUE.tries, ["Nov 27!"]],
  [217, "Contains Duplicate", "Easy", "Arrays & Hashing", HUE.arrays, ["Oct 2", "Aug 4"]],
  [56, "Merge Intervals", "Medium", "Intervals", HUE.intervals, ["Oct 15", "Oct 14!"]],
  [20, "Valid Parentheses", "Easy", "Stack", HUE.stack, ["Aug 25"]],
] as const;

/**
 * The phase while on screen, shown and with motion allowed; else the finished state. Each time
 * the slide comes back it plays again from a submission not judged yet.
 */
function usePhase(ref: React.RefObject<Element | null>, active: boolean): ExtensionPhase {
  const onScreen = useOnScreen(ref);
  const reduced = usePrefersReducedMotion();
  const [phase, setPhase] = React.useState<ExtensionPhase>("panel");
  const elapsed = React.useRef(0);

  React.useEffect(() => {
    if (reduced) {
      setPhase("panel");
      return;
    }
    if (!onScreen || !active) return;
    elapsed.current = EXTENSION_REPLAY_MS;
    setPhase(extensionPhaseAt(EXTENSION_REPLAY_MS));
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      elapsed.current += now - last;
      last = now;
      setPhase(extensionPhaseAt(elapsed.current));
    }, 100);
    return () => window.clearInterval(timer);
  }, [onScreen, reduced, active]);

  return phase;
}

/** `phone={false}`: left out on phones, so the panel fits over the page there. */
function Field({
  label,
  phone = true,
  children,
}: {
  label: string;
  phone?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1", !phone && "max-sm:hidden")}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

/** The compact Log panel, drawn with LeetLog's own primitives, as the Extension shows it. */
function LogPanel() {
  return (
    <div className="flex w-full flex-col overflow-hidden rounded-card border border-gray-6 bg-gray-1 text-left shadow-popover sm:w-popover">
      <div className="flex flex-col gap-2 border-gray-6 border-b px-3 py-3">
        <ProblemName
          name="Climbing Stairs"
          number={70}
          align={false}
          className="font-medium text-14 text-gray-12"
        />
        <div className="flex items-center gap-3">
          <Chip appearance="text" tint={difficultyTint.Easy}>
            Easy
          </Chip>
          <Chip tint={TOPIC_HUE}>1-D DP</Chip>
        </div>
      </div>
      <div className="flex flex-col gap-3 p-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <div className={cn(fieldClass, "flex h-8 items-center text-14 sm:text-13")}>Today</div>
          </Field>
          <Field label="Minutes taken">
            <div
              className={cn(fieldClass, "flex h-8 items-center text-14 tabular-nums sm:text-13")}
            >
              12
            </div>
          </Field>
        </div>
        <Field label="Solved?">
          <div className="grid grid-cols-2 gap-2">
            {LOGGED_SOLVE_STATUSES.map((status) => (
              <div
                key={status}
                className={cn(
                  "flex h-8 items-center rounded-control border px-2",
                  status === "Yes" ? "border-gray-8 bg-gray-4" : "border-gray-6 bg-gray-1",
                )}
              >
                <Chip appearance="dot" tint={solveTint[status]}>
                  {status}
                </Chip>
              </div>
            ))}
          </div>
        </Field>
        <Field label="Redo date" phone={false}>
          {/* As the panel's DatePicker draws an empty value (#390). */}
          <div className={cn(fieldClass, "flex h-8 items-center text-14 text-gray-9 sm:text-13")}>
            (Optional)
          </div>
        </Field>
        <Field label="Reflection" phone={false}>
          <div className={cn(fieldClass, "flex h-16 items-start py-2 text-14 sm:text-13")}>
            <span className="h-4 w-px shrink-0 animate-pulse bg-gray-12 motion-reduce:animate-none" />
            <span className="text-gray-9">What did you learn?</span>
          </div>
        </Field>
        <span className={cn(buttonVariants({ variant: "primary" }), "w-full")}>Save</span>
      </div>
    </div>
  );
}

/** A neutral problem page: statement bars, an editor and a result line. */
function ProblemPage({ accepted }: { accepted: boolean }) {
  return (
    <div className="grid h-full grid-cols-1 gap-3 p-3 sm:grid-cols-5">
      <div className="flex flex-col gap-3 rounded-control border border-gray-6 bg-gray-1 p-4 max-sm:hidden sm:col-span-2">
        <div className="h-3 w-1/2 rounded-full bg-gray-5" />
        {STATEMENT.map((width, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
          <div key={index} className={cn("h-2 rounded-full bg-gray-4", width)} />
        ))}
      </div>
      <div className="flex flex-col overflow-hidden rounded-control border border-gray-6 bg-gray-1 sm:col-span-3">
        <pre className="flex-1 overflow-hidden p-4 font-mono text-12 text-gray-12">
          {CODE.map((line, index) => (
            <div key={line} className="flex gap-4 whitespace-pre">
              <span className="w-4 shrink-0 select-none text-right text-gray-9">{index + 1}</span>
              <span>{line}</span>
            </div>
          ))}
        </pre>
        <div className="flex h-10 items-center gap-3 border-gray-6 border-t px-4 text-13">
          <span
            style={tintStyle(TINT.green)}
            className={cn(
              "tint-text font-semibold transition-opacity duration-300 ease-out motion-reduce:transition-none",
              accepted ? "opacity-100" : "opacity-0",
            )}
          >
            Accepted
          </span>
        </div>
      </div>
    </div>
  );
}

function Checked() {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center rounded-chip bg-accent text-accent-contrast">
      <Check className="size-3" strokeWidth={2.5} />
    </span>
  );
}

/** LeetLog's Import page in small, drawn with its own primitives. */
function ImportPage() {
  return (
    <div className="flex h-full flex-col gap-3 p-3 text-left sm:p-6">
      <span className="font-semibold text-16 text-gray-12 tracking-tight">Import</span>
      <div className="overflow-hidden rounded-card border border-gray-6 bg-gray-1">
        {IMPORT_ROWS.map(([number, name, difficulty, topic, hue, days]) => (
          <div
            key={number}
            className="flex min-h-10 items-center gap-3 border-gray-6 border-b px-3 py-2 text-13 last:border-b-0"
          >
            <Checked />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <ProblemName
                name={name}
                number={number}
                digits={3}
                nameClassName="truncate"
                className="text-gray-12"
              />
              <span className="flex flex-wrap gap-1 sm:hidden">
                {days.map((day) => (
                  <DayChip key={day} day={day} />
                ))}
              </span>
            </div>
            <span className="hidden w-col-difficulty sm:block">
              <Chip appearance="text" tint={difficultyTint[difficulty]}>
                {difficulty}
              </Chip>
            </span>
            <span className="hidden w-col-topic lg:block">
              <Chip tint={hue}>{topic}</Chip>
            </span>
            <span className="hidden w-col-lg flex-wrap gap-1 sm:flex">
              {days.map((day) => (
                <DayChip key={day} day={day} />
              ))}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="flex flex-wrap gap-x-4 text-12 text-gray-11">
          <span>
            <span className="font-medium text-gray-12">LeetCode</span> 13 submissions read
          </span>
          <span>
            <span className="font-medium text-gray-12">NeetCode</span> 25 submissions read
          </span>
        </span>
        <span className={buttonVariants({ variant: "primary" })}>
          Import 7 Problems · 12 Attempts
        </span>
      </div>
    </div>
  );
}

function DayChip({ day }: { day: string }) {
  const failed = day.endsWith("!");
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-chip border border-gray-6 px-2 text-12 text-gray-12 tabular-nums",
        failed && "border-dashed",
      )}
    >
      {failed ? day.slice(0, -1) : day}
      {failed ? <X className="size-3" strokeWidth={1.5} /> : null}
    </span>
  );
}

/**
 * The Extension section: two slides with dots, like the Showcase. First a problem page where a
 * submission is Accepted and the Log panel slides in, filled in; then the Import page. It turns
 * and plays only on screen, unhovered and with motion allowed; otherwise, and without
 * JavaScript, it shows the first slide's finished state. Slides (and page and panel) share one
 * grid cell, so nothing moves while it plays.
 */
export function ExtensionSection({ signedIn }: { signedIn: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [active, setActive] = React.useState(0);
  const [held, setHeld] = React.useState(false);
  const onScreen = useOnScreen(ref);
  const reduced = usePrefersReducedMotion();
  const phase = usePhase(ref, active === 0);
  const turning = onScreen && !held && !reduced;

  // Keyed on `active`, so choosing a slide by hand restarts its full time.
  React.useEffect(() => {
    if (!turning) return;
    const timer = window.setTimeout(
      () => setActive((index) => nextIndex(index, SLIDES.length)),
      SLIDES[active].ms,
    );
    return () => window.clearTimeout(timer);
  }, [turning, active]);

  const link = "text-gray-12 underline underline-offset-2 hover:text-accent-text";
  return (
    <section id="extension" aria-labelledby="extension-title" className="py-16">
      <LandingContainer className="grid gap-8 lg:grid-cols-3 lg:items-center lg:gap-12">
        <div className="flex flex-col gap-2">
          <h2 id="extension-title" className="font-semibold text-20 text-gray-12 tracking-tight">
            Chrome/Brave Extension
          </h2>
          <div className="flex max-w-prose flex-col gap-3 text-16 text-gray-11">
            <p>
              <span className="font-medium text-gray-12">Log it the moment it's Accepted.</span> On
              LeetCode and NeetCode it opens the Log panel when a submission is Accepted, with the
              problem, time and outcome filled in. You write the Reflection.
            </p>
            <p>
              <span className="font-medium text-gray-12">Bring your history.</span> It reads
              everything you solved there before and shows it in LeetLog to pick from. Run it again
              any time: only what's new comes in.{" "}
              <a href={setupHref(SETUP_CARDS.browserExtension, signedIn)} className={link}>
                Set up instructions.
              </a>
            </p>
          </div>
        </div>
        {/* The visual on the left from lg up; the text first below. */}
        <div
          ref={ref}
          className="lg:order-first lg:col-span-2"
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
        >
          {/* A LeetCode or NeetCode page has no address: it would name one site or the other. */}
          <BrowserFrame address={active === 1 ? "leetlog.dev" : null}>
            <div className="grid grid-cols-1">
              {SLIDES.map((slide, index) => (
                <div
                  key={slide.id}
                  id={`extension-panel-${slide.id}`}
                  role="tabpanel"
                  aria-labelledby={`extension-tab-${slide.id}`}
                  className={cn(
                    "col-start-1 row-start-1 grid min-w-0 grid-cols-1 transition-opacity duration-500 motion-reduce:transition-none",
                    index === active ? "opacity-100" : "pointer-events-none opacity-0",
                  )}
                >
                  <div className="col-start-1 row-start-1 grid min-w-0 grid-cols-1" aria-hidden>
                    {slide.id === "log" ? (
                      <>
                        <div className="col-start-1 row-start-1">
                          <ProblemPage accepted={phase !== "idle"} />
                        </div>
                        <div
                          className={cn(
                            // Over the page, top right; on phones full width, ending above "Accepted".
                            "col-start-1 row-start-1 self-start justify-self-end p-3 pb-16 transition duration-500 ease-out motion-reduce:transition-none max-sm:w-full sm:p-6",
                            phase === "panel"
                              ? "translate-x-0 opacity-100"
                              : "translate-x-8 opacity-0",
                          )}
                        >
                          <LogPanel />
                        </div>
                      </>
                    ) : (
                      <div className="col-start-1 row-start-1 min-w-0">
                        <ImportPage />
                      </div>
                    )}
                  </div>
                  <p className="sr-only">{DESCRIPTION[slide.id]}</p>
                </div>
              ))}
            </div>
          </BrowserFrame>
          <CarouselDots
            idPrefix="extension"
            slides={SLIDES}
            active={active}
            onChange={setActive}
            label="Extension views"
            className="mt-4"
          />
        </div>
      </LandingContainer>
    </section>
  );
}
