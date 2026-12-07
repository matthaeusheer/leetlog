"use client";

import * as React from "react";
import { SETUP_CARDS, setupHref } from "@/features/settings/setup-links";
import { cn } from "@/lib/cn";
import { TINT, tintStyle } from "@/lib/tints";
import {
  AGENT_CHAT,
  type ChatLine,
  chatTimeline,
  type DiffLine,
  PACE,
  progressAt,
  type Step,
} from "./agent-chat-data";
import { LandingContainer } from "./landing-container";
import { useOnScreen, usePrefersReducedMotion } from "./motion";

const TIMELINE = chatTimeline(AGENT_CHAT);
/** The finished conversation fades out this long before it starts over. */
const FADE_MS = 500;

/** A terminal window: hairline border, three neutral dots; no client named, any Agent fits. */
function TerminalFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-card border border-gray-6 bg-gray-2">
      <div className="flex h-8 items-center gap-2 border-b border-gray-6 px-3" aria-hidden>
        <span className="size-3 rounded-full bg-gray-6" />
        <span className="size-3 rounded-full bg-gray-6" />
        <span className="size-3 rounded-full bg-gray-6" />
      </div>
      {children}
    </div>
  );
}

/** Claude's mark in front of its lines, in the lamp's orange. */
function Mark({ pending = false }: { pending?: boolean }) {
  return (
    <span
      style={tintStyle(pending ? null : TINT.orange)}
      className={cn("tint-text shrink-0 select-none", pending && "animate-pulse")}
    >
      ⏺
    </span>
  );
}

function Caret() {
  return <span className="ml-px inline-block h-4 w-2 animate-pulse bg-gray-11 align-text-bottom" />;
}

function Diff({ lines, shown }: { lines: DiffLine[]; shown: number }) {
  return (
    <div className="ml-6 overflow-hidden rounded-control border border-gray-6">
      {lines.slice(0, shown).map((line) => (
        <div
          key={line.text}
          style={tintStyle(line.sign === "+" ? TINT.green : TINT.red)}
          className="tint-chip flex gap-3 px-3 py-1"
        >
          <span className="select-none">{line.sign}</span>
          <span className="whitespace-pre-wrap break-words">{line.text}</span>
        </div>
      ))}
    </div>
  );
}

/** One part of the conversation as far as it has played (`progress` 0 to 1). */
function Part({ line, step, time }: { line: ChatLine; step: Step; time: number }) {
  const progress = progressAt(step, time);
  if (line.kind === "user") {
    if (time < (step.sent ?? step.end)) return null;
    return (
      <div className="flex gap-2 rounded-control bg-gray-4 px-3 py-2 text-gray-12">
        <span className="select-none text-gray-10">&gt;</span>
        <span>{line.text}</span>
      </div>
    );
  }
  if (progress === 0) return null;
  if (line.kind === "claude") {
    const words = line.text.split(" ");
    return (
      <div className="flex gap-2">
        <Mark />
        <p className="text-gray-12">
          {words.slice(0, Math.ceil(progress * words.length)).join(" ")}
        </p>
      </div>
    );
  }
  if (line.kind === "tool") {
    const done = progress === 1;
    return (
      <div className="flex flex-col">
        <div className="flex gap-2">
          <Mark pending={!done} />
          <span className="text-gray-12">
            leetlog <span className="text-gray-10">·</span> {line.name}
          </span>
        </div>
        {done ? (
          <div className="ml-6 flex gap-2 text-gray-11">
            <span className="select-none text-gray-9">⎿</span>
            <span>{line.result}</span>
          </div>
        ) : null}
      </div>
    );
  }
  return <Diff lines={line.lines} shown={Math.ceil(progress * line.lines.length)} />;
}

/** "Thinking" after a user message, until Claude's first part starts. */
function thinkingAt(time: number): boolean {
  return TIMELINE.steps.some((step, index) => {
    const next = TIMELINE.steps[index + 1];
    return (
      AGENT_CHAT[index]?.kind === "user" &&
      next !== undefined &&
      time >= (step.sent ?? step.end) &&
      time < next.start
    );
  });
}

/** What the prompt box holds at `time`: the user message being typed, if any. */
function typingAt(time: number): string | null {
  for (const [index, step] of TIMELINE.steps.entries()) {
    const line = AGENT_CHAT[index];
    if (line?.kind !== "user" || time < step.start || time >= (step.sent ?? step.end)) continue;
    const typed = (time - step.start) / ((step.sent ?? step.end) - step.start - PACE.send);
    return line.text.slice(0, Math.floor(Math.min(1, typed) * line.text.length));
  }
  return null;
}

/** The conversation at `time` ms into the loop; `null` is the finished one. */
function Transcript({ time }: { time: number | null }) {
  const at = time ?? Number.POSITIVE_INFINITY;
  const typing = time === null ? null : typingAt(at);
  return (
    <div className="flex h-full flex-col gap-3 p-4">
      {/* Phones: a fixed-height terminal that keeps the newest lines in view (older ones leave
          at the top). Wider: the whole conversation, top down. */}
      <div className="flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-hidden *:shrink-0 sm:justify-start">
        {AGENT_CHAT.map((line, index) => {
          const step = TIMELINE.steps[index] as Step;
          return <Part key={step.line} line={line} step={step} time={at} />;
        })}
        {time !== null && thinkingAt(at) ? (
          <div className="flex gap-2 text-gray-10">
            <span style={tintStyle(TINT.orange)} className="tint-text animate-pulse">
              *
            </span>
            Thinking…
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 gap-2 rounded-control border border-gray-6 px-3 py-2 text-gray-12">
        <span className="select-none text-gray-10">&gt;</span>
        <span>
          {typing}
          {time !== null ? <Caret /> : null}
        </span>
      </div>
    </div>
  );
}

/** Milliseconds into the loop while on screen and motion is allowed; `null` shows it finished. */
function useLoopTime(ref: React.RefObject<Element | null>): number | null {
  const onScreen = useOnScreen(ref);
  const reduced = usePrefersReducedMotion();
  const [time, setTime] = React.useState<number | null>(null);
  const elapsed = React.useRef(0);

  React.useEffect(() => {
    if (reduced) {
      setTime(null);
      return;
    }
    setTime(elapsed.current % TIMELINE.total);
    if (!onScreen) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsed.current += now - last;
      last = now;
      setTime(elapsed.current % TIMELINE.total);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [onScreen, reduced]);

  return time;
}

/**
 * The Agents section: a scripted Agent session extending a Template through LeetLog's MCP
 * server (docs/concepts/mcp.md). Plays only on screen with motion allowed; otherwise, and without
 * JavaScript, it shows the whole conversation. The finished conversation, drawn invisibly
 * underneath, sizes the frame, so nothing moves while it plays; on phones the frame has a fixed
 * height instead, so it fits the screen.
 */
export function AgentChat({ signedIn }: { signedIn: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const time = useLoopTime(ref);
  const fading = time !== null && time > TIMELINE.total - FADE_MS;

  return (
    <section id="agents" aria-labelledby="agents-title" className="py-16">
      <LandingContainer className="grid gap-8 lg:grid-cols-3 lg:items-center lg:gap-12">
        <div className="flex flex-col gap-2">
          <h2 id="agents-title" className="font-semibold text-20 text-gray-12 tracking-tight">
            LeetLog MCP Server
          </h2>
          <p className="max-w-prose text-16 text-gray-11">
            <span className="font-medium text-gray-12">Think it through with your agent.</span>{" "}
            Connect Claude or any other MCP agent: it reads your templates, talks them through with
            you and saves what you learned.{" "}
            <a
              href={setupHref(SETUP_CARDS.connectAgent, signedIn)}
              className="text-gray-12 underline underline-offset-2 hover:text-accent-text"
            >
              Set up instructions.
            </a>
          </p>
        </div>
        <div ref={ref} className="lg:col-span-2">
          <TerminalFrame>
            <div
              className="grid font-mono text-12 max-sm:h-phone-chat max-sm:grid-rows-1 sm:text-14"
              aria-hidden
            >
              {/* Sizes the frame from sm up; phones have a fixed height. */}
              <div className="invisible col-start-1 row-start-1 max-sm:hidden">
                <Transcript time={null} />
              </div>
              <div
                className={cn(
                  "col-start-1 row-start-1 min-h-0 transition-opacity duration-500 motion-reduce:transition-none",
                  fading ? "opacity-0" : "opacity-100",
                )}
              >
                <Transcript time={time} />
              </div>
            </div>
          </TerminalFrame>
          <ol className="sr-only">
            {AGENT_CHAT.map((line, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed script
              <li key={index}>{describe(line)}</li>
            ))}
          </ol>
        </div>
      </LandingContainer>
    </section>
  );
}

/** A part as a screen reader hears it. */
function describe(line: ChatLine): string {
  if (line.kind === "user") return `You: ${line.text}`;
  if (line.kind === "claude") return `Agent: ${line.text}`;
  if (line.kind === "tool") return `The agent uses LeetLog, ${line.name}: ${line.result}`;
  return `Change: ${line.lines.map((diff) => `${diff.sign === "+" ? "add" : "remove"} ${diff.text}`).join("; ")}`;
}
