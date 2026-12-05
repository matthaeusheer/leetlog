/**
 * The landing's Agent conversation: a user and Claude extend a Template over LeetLog's MCP server
 * (ADR 0018). Pure: the script and when each part plays.
 */

export type DiffLine = { sign: "-" | "+"; text: string };

export type ChatLine =
  /** Typed into the prompt box, then sent into the transcript. */
  | { kind: "user"; text: string }
  /** Claude's answer, streamed word by word. */
  | { kind: "claude"; text: string }
  /** A LeetLog tool call and its one-line result. */
  | { kind: "tool"; name: string; result: string }
  | { kind: "diff"; lines: DiffLine[] };

export const AGENT_CHAT: ChatLine[] = [
  {
    kind: "user",
    text: "I solved Clone Graph with DFS. Let's update my graph traversal template.",
  },
  { kind: "tool", name: "get_template", result: "DFS on a graph · 1 code example" },
  { kind: "claude", text: "Got it. What would you change, and why?" },
  {
    kind: "user",
    text: "Make visited a hash map, original → clone. It tracks what's seen and holds the copies.",
  },
  { kind: "claude", text: "Exactly: one map, two jobs. Here's the change:" },
  {
    kind: "diff",
    lines: [
      { sign: "-", text: "visited = set()" },
      { sign: "+", text: "old_to_new = {}  # visited, and the copies" },
    ],
  },
  { kind: "claude", text: "Save it to your template?" },
  { kind: "user", text: "Yes. Anything I'm missing?" },
  { kind: "tool", name: "update_template", result: "DFS on a graph · variation added" },
  { kind: "tool", name: "link", result: "Clone Graph ↔ DFS on a graph" },
  {
    kind: "claude",
    text: "Saved and linked. Nothing missing: your learning is in the template. Next, try Copy List with Random Pointer to apply it once more.",
  },
];

/** Pace, in ms: a calm typist, Claude a little faster, and time to read before anyone answers. */
export const PACE = {
  typePerChar: 38,
  /** Between the last typed character and the message moving up. */
  send: 450,
  /** Claude "thinking" before a reply, after a user message. */
  think: 900,
  streamPerWord: 55,
  /** A tool call runs this long before its result shows. */
  tool: 650,
  diffPerLine: 260,
  /** Reading time per character of what Claude just said, before the user types again. */
  readPerChar: 32,
  readMin: 1400,
  /** Between two parts of one Claude turn. */
  gap: 250,
  /** The finished conversation stays up this long before it starts over. */
  hold: 6000,
} as const;

export type Step = {
  line: number;
  /** When the part starts: typing, thinking or the tool's spinner. */
  start: number;
  /** When it is fully shown (in the transcript, for a user message). */
  end: number;
  /** User messages only: when they move from the prompt box into the transcript. */
  sent?: number;
};

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** When each part of `lines` plays, and how long the loop lasts (the hold included). */
export function chatTimeline(lines: ChatLine[]): { steps: Step[]; total: number } {
  const steps: Step[] = [];
  let at = 600;
  let previous: ChatLine["kind"] | null = null;
  /** Characters Claude has shown since the user last spoke: the reading time before replying. */
  let toRead = 0;
  lines.forEach((line, index) => {
    if (line.kind === "user") {
      if (previous !== null) at += Math.max(PACE.readMin, toRead * PACE.readPerChar);
      toRead = 0;
      const typed = at + line.text.length * PACE.typePerChar;
      const sent = typed + PACE.send;
      steps.push({ line: index, start: at, end: sent, sent });
      at = sent;
    } else {
      at += previous === "user" ? PACE.think : PACE.gap;
      const length =
        line.kind === "claude"
          ? words(line.text) * PACE.streamPerWord
          : line.kind === "tool"
            ? PACE.tool
            : line.lines.length * PACE.diffPerLine;
      steps.push({ line: index, start: at, end: at + length });
      at += length;
      toRead +=
        line.kind === "claude"
          ? line.text.length
          : line.kind === "tool"
            ? line.result.length / 2
            : line.lines.reduce((sum, diff) => sum + diff.text.length, 0);
    }
    previous = line.kind;
  });
  return { steps, total: at + PACE.hold };
}

/** How much of each part shows at `time` ms into the loop: 0 (not yet) to 1 (complete). */
export function progressAt(step: Step, time: number): number {
  if (time <= step.start) return 0;
  if (time >= step.end) return 1;
  return (time - step.start) / (step.end - step.start);
}
