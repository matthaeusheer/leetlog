import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { fieldClass } from "@/components/ui/input";
import { ProblemName } from "@/components/ui/problem-name";
import { cn } from "@/lib/cn";
import { type Difficulty, difficultyTint } from "@/lib/enums";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { factsOf, PROBLEM_TABLE } from "../problem-table/lookup";
import { customFacts, factsOfProblem } from "./log-form";
import type { Account } from "./panel";
import { type Hit, searchProblems } from "./search";
import { LoginButton } from "./shared";

/** Rows drawn at first while browsing; more as the list scrolls. */
const PAGE = 60;

const rowClass =
  "flex h-8 w-full items-center gap-2 px-4 text-left text-14 hover:bg-gray-3 focus-visible:-outline-offset-2 active:bg-gray-4";

function factsOfHit(hit: Hit): ProblemFacts {
  if (hit.kind === "mine") return factsOfProblem(hit.problem);
  return factsOf(hit.problem, hit.problem.number === null ? "neetcode" : "leetcode");
}

/** The toolbar popup's first step: which problem to log (as the phone Log sheet's pick step). */
export function PickStep({
  account,
  query,
  onQuery,
  onPick,
  onRetry,
}: {
  account: Account;
  query: string;
  onQuery: (query: string) => void;
  onPick: (facts: ProblemFacts) => void;
  onRetry: () => void;
}) {
  const problems = account.status === "ready" ? account.context.problems : [];
  const found = useMemo(
    () => searchProblems(query, problems, PROBLEM_TABLE.all),
    [query, problems],
  );
  const [shown, setShown] = useState(PAGE);
  const browsing = !query.trim();
  const mine = found.hits.filter((hit) => hit.kind === "mine");
  const rest = found.hits.filter((hit) => hit.kind === "table");
  const restShown = browsing ? rest.slice(0, Math.max(0, shown - mine.length)) : rest;
  const first = browsing ? undefined : found.hits[0];

  const hitRow = (hit: Hit) => (
    <li key={hit.key}>
      <button type="button" className={rowClass} onClick={() => onPick(factsOfHit(hit))}>
        <ProblemName name={hit.title} number={hit.number} className="flex-1" />
        <DifficultyText value={hit.problem.difficulty} />
      </button>
    </li>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 p-4 pb-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-2 left-3 size-4 text-gray-9"
            strokeWidth={1.5}
          />
          <input
            type="text"
            // biome-ignore lint/a11y/noAutofocus: the popup was opened to type here
            autoFocus
            value={query}
            onChange={(event) => {
              onQuery(event.target.value);
              setShown(PAGE);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || account.status !== "ready") return;
              event.preventDefault();
              if (first) onPick(factsOfHit(first));
              else if (found.custom) onPick(customFacts(found.custom));
            }}
            autoComplete="off"
            spellCheck={false}
            placeholder="Problem name or number"
            aria-label="Problem"
            className={cn(fieldClass, "h-8 pl-10 text-14")}
          />
        </div>
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto pb-2"
        onScroll={(event) => {
          const list = event.currentTarget;
          if (list.scrollTop + list.clientHeight > list.scrollHeight - 200)
            setShown((before) => before + PAGE);
        }}
      >
        {account.status === "signed_out" ? (
          <div className="flex justify-center p-8">
            <LoginButton />
          </div>
        ) : account.status === "failed" ? (
          <div className="flex flex-col items-center gap-3 p-8">
            <p className="text-13 text-danger">{account.error}</p>
            <Button onClick={onRetry}>Retry</Button>
          </div>
        ) : account.status === "ready" ? (
          <div className="animate-fade-in">
            {mine.length ? <Group heading="Your problems">{mine.map(hitRow)}</Group> : null}
            {restShown.length ? (
              <Group heading={mine.length ? "All problems" : undefined}>
                {restShown.map(hitRow)}
              </Group>
            ) : null}
            {found.custom ? (
              <Group heading={found.hits.length ? undefined : "No match"}>
                <li>
                  <button
                    type="button"
                    className={rowClass}
                    onClick={() => found.custom && onPick(customFacts(found.custom))}
                  >
                    <Plus className="size-4 shrink-0 text-gray-10" strokeWidth={1.5} />
                    <span className="truncate">Log “{found.custom}”</span>
                  </button>
                </li>
              </Group>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Group({ heading, children }: { heading?: string; children: React.ReactNode }) {
  return (
    <section className="pt-2">
      {heading ? <h3 className="px-4 pt-2 pb-1 text-12 text-gray-10">{heading}</h3> : null}
      <ul>{children}</ul>
    </section>
  );
}

export function DifficultyText({ value }: { value: Difficulty | null }) {
  return value ? (
    <Chip appearance="text" tint={difficultyTint[value]}>
      {value}
    </Chip>
  ) : null;
}
