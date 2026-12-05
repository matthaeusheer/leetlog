"use client";

import * as React from "react";
import { buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { fieldClass, Label } from "@/components/ui/input";
import { ProblemName } from "@/components/ui/problem-name";
import { SETUP_CARDS, setupHref } from "@/features/settings/setup-links";
import { cn } from "@/lib/cn";
import { difficultyTint, SOLVE_STATUSES, solveTint } from "@/lib/enums";
import { TINT, tintStyle } from "@/lib/tints";
import { type ExtensionPhase, extensionPhaseAt } from "./extension-demo";
import { LandingContainer } from "./landing-container";
import { useOnScreen, usePrefersReducedMotion } from "./motion";
import { BrowserFrame } from "./showcase";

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

const DESCRIPTION =
  "A problem page where a submission is Accepted. The leetlog.dev Log panel opens at the top right, filled in: 70 Climbing Stairs, Easy, 1-D DP, today, 12 minutes, Solved? Yes, no Redo date, the Reflection empty, and Save.";

/** The phase while on screen with motion allowed; else the finished state. */
function usePhase(ref: React.RefObject<Element | null>): ExtensionPhase {
  const onScreen = useOnScreen(ref);
  const reduced = usePrefersReducedMotion();
  const [phase, setPhase] = React.useState<ExtensionPhase>("panel");
  const elapsed = React.useRef(0);

  React.useEffect(() => {
    if (reduced) {
      setPhase("panel");
      return;
    }
    if (!onScreen) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      elapsed.current += now - last;
      last = now;
      setPhase(extensionPhaseAt(elapsed.current));
    }, 100);
    return () => window.clearInterval(timer);
  }, [onScreen, reduced]);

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
            {SOLVE_STATUSES.map((status) => (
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

/**
 * The Extension section: a problem page where a submission is Accepted and the Log panel slides
 * in, filled in. Plays only on screen with motion allowed; otherwise, and without JavaScript, it
 * shows the finished state. Page and panel share one grid cell, so nothing moves while it plays.
 */
export function ExtensionSection({ signedIn }: { signedIn: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const phase = usePhase(ref);

  return (
    <section id="extension" aria-labelledby="extension-title" className="py-16">
      <LandingContainer className="grid gap-8 lg:grid-cols-3 lg:items-center lg:gap-12">
        <div className="flex flex-col gap-2">
          <h2 id="extension-title" className="font-semibold text-20 text-gray-12 tracking-tight">
            Log it the moment it's Accepted
          </h2>
          <p className="max-w-prose text-16 text-gray-11">
            The leetlog.dev extension for Chrome and Brave opens the Log panel on LeetCode and
            NeetCode when a submission is Accepted, with the problem, time and outcome filled in.
            You write the Reflection.{" "}
            <a
              href={setupHref(SETUP_CARDS.browserExtension, signedIn)}
              className="text-gray-12 underline underline-offset-2 hover:text-accent-text"
            >
              Set up instructions.
            </a>
          </p>
        </div>
        {/* The visual on the left from lg up; the text first below. */}
        <div ref={ref} className="lg:order-first lg:col-span-2">
          {/* A LeetCode or NeetCode page: no address, it would name one site or the other. */}
          <BrowserFrame address={null}>
            <div className="grid" aria-hidden>
              <div className="col-start-1 row-start-1">
                <ProblemPage accepted={phase !== "idle"} />
              </div>
              <div
                className={cn(
                  // Over the page, top right; on phones full width, ending above "Accepted".
                  "col-start-1 row-start-1 self-start justify-self-end p-3 pb-16 transition duration-500 ease-out motion-reduce:transition-none max-sm:w-full sm:p-6",
                  phase === "panel" ? "translate-x-0 opacity-100" : "translate-x-8 opacity-0",
                )}
              >
                <LogPanel />
              </div>
            </div>
          </BrowserFrame>
          <p className="sr-only">{DESCRIPTION}</p>
        </div>
      </LandingContainer>
    </section>
  );
}
