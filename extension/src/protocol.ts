/**
 * What the Extension says to LeetLog (`/api/extension/*`, docs/specs/browser-extension-grill.md)
 * and how its pages ask the background worker to say it.
 */
import type { Difficulty, SolveStatus } from "@/lib/enums";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import type { Tint } from "@/lib/tints";

/** One of the user's Problems, as the context answer lists it. */
export type ContextProblem = {
  id: string;
  name: string;
  leetcode_number: number | null;
  difficulty: Difficulty | null;
  topic_id: string | null;
};

export type ContextTopic = { id: string; name: string; hue: Tint };

/** `GET /api/extension/context`, 200. */
export type Context = {
  problems: ContextProblem[];
  topics: ContextTopic[];
  /** Room for a new Problem under the Plan's limit. */
  canCreateProblem: boolean;
};

/** `POST /api/extension/attempts` body. */
export type AttemptRequest = {
  problem: {
    /** The client's id for the Problem, used only when it is new. */
    id: string;
    facts: ProblemFacts;
    topic_id: string | null;
    difficulty: Difficulty | null;
  };
  attempt: {
    id: string;
    attempted_on: string;
    time_taken_min: number | null;
    solved: SolveStatus | null;
    redo_on: string | null;
    reflection: string | null;
  };
};

/** `POST /api/extension/attempts`, 200. */
export type Saved = { problemId: string; attemptId: string; created: boolean };

/** Why LeetLog did not answer as asked. */
export type Failure =
  | { kind: "signed_out" }
  /** The Demo: read-only, shown as signed out. */
  | { kind: "read_only" }
  /** A new Problem over the Free Plan's limit. */
  | { kind: "limit" }
  | { kind: "invalid"; error: string }
  /** No answer: offline, DNS, LeetLog down. */
  | { kind: "network" }
  | { kind: "server"; error: string };

export type Result<T> = { kind: "ok"; value: T } | Failure;

/** Panel → background (`chrome.runtime.sendMessage`). */
export type Message = { type: "context" } | { type: "save"; body: AttemptRequest };

/** The background's answer to each message. */
export type Answer<M extends Message> = M extends { type: "context" }
  ? Result<Context>
  : Result<Saved>;
