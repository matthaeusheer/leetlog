import { describe, expect, it } from "vitest";
import { AGENT_CHAT, chatTimeline, PACE, progressAt } from "./agent-chat-data";

const { steps, total } = chatTimeline(AGENT_CHAT);

describe("agent chat script", () => {
  it("stays short enough to read at a glance", () => {
    for (const line of AGENT_CHAT) {
      if (line.kind === "user" || line.kind === "claude")
        expect(line.text.length).toBeLessThan(140);
    }
    expect(AGENT_CHAT.length).toBeLessThanOrEqual(12);
  });

  it("alternates: the user opens, Claude closes", () => {
    expect(AGENT_CHAT[0]?.kind).toBe("user");
    expect(AGENT_CHAT.at(-1)?.kind).toBe("claude");
  });
});

describe("chatTimeline", () => {
  it("plays every part once, in order, without overlap", () => {
    expect(steps.map((step) => step.line)).toEqual(AGENT_CHAT.map((_, index) => index));
    for (let index = 1; index < steps.length; index++) {
      expect(steps[index]?.start).toBeGreaterThanOrEqual(steps[index - 1]?.end ?? 0);
    }
  });

  it("gives the reader time before the user answers Claude", () => {
    AGENT_CHAT.forEach((line, index) => {
      if (line.kind !== "user" || index === 0) return;
      const gap = (steps[index]?.start ?? 0) - (steps[index - 1]?.end ?? 0);
      expect(gap).toBeGreaterThanOrEqual(PACE.readMin);
    });
  });

  it("lasts long enough to read and short enough to watch (with the hold)", () => {
    expect(total).toBeGreaterThan(25_000);
    expect(total).toBeLessThan(50_000);
  });

  it("sends a user message only after it is typed", () => {
    for (const step of steps) if (step.sent !== undefined) expect(step.sent).toBe(step.end);
  });
});

describe("progressAt", () => {
  const step = { line: 0, start: 100, end: 300 };
  it("is 0 before, 1 after, linear between", () => {
    expect(progressAt(step, 50)).toBe(0);
    expect(progressAt(step, 200)).toBe(0.5);
    expect(progressAt(step, 400)).toBe(1);
  });
});
