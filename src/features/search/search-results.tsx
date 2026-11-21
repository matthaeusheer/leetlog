"use client";

import { BookOpen, Code2, Lightbulb, MessageSquareText, Table2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CommandGroup, CommandItem } from "@/components/ui/command";
import { highlightSegments } from "@/lib/highlight";
import { type SearchHit, type SearchKind, searchAll } from "./actions";

const GROUPS: { kind: SearchKind; label: string; icon: typeof Table2 }[] = [
  { kind: "problem", label: "Problems", icon: Table2 },
  { kind: "pattern", label: "Patterns", icon: Lightbulb },
  { kind: "template", label: "Templates", icon: BookOpen },
  { kind: "code", label: "Code", icon: Code2 },
  { kind: "attempt", label: "Reflections", icon: MessageSquareText },
];

function hrefFor(hit: SearchHit) {
  switch (hit.kind) {
    case "problem":
      return `/tracker?problem=${hit.id}`;
    case "attempt":
      return `/tracker?problem=${hit.parentId}`;
    case "template":
      return `/templates/${hit.id}`;
    case "code":
      return `/templates/${hit.parentId}`;
    case "pattern":
      return `/patterns/${hit.id}`;
  }
}

function Highlighted({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightSegments(text, query).map((segment, index) =>
        segment.match ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: static split of one string
          <mark key={index} className="rounded-chip bg-accent-subtle px-px text-gray-12">
            {segment.text}
          </mark>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: static split of one string
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}

/** Grouped full-text results for the ⌘K palette. */
export function SearchResults({ query, close }: { query: string; close: () => void }) {
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [settled, setSettled] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (!query.trim()) {
      setHits([]);
      setSettled("");
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const results = await searchAll(query);
        if (!cancelled) {
          setHits(results);
          setSettled(query);
        }
      } catch {
        if (!cancelled) setHits([]);
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  if (!query.trim()) return null;
  if (settled === query && !hits.length) {
    return <p className="px-2 py-3 text-13 text-gray-11">No results for “{query}”</p>;
  }

  return (
    <>
      {GROUPS.map(({ kind, label, icon: Icon }) => {
        const items = hits.filter((hit) => hit.kind === kind);
        if (!items.length) return null;
        return (
          <CommandGroup key={kind} heading={label}>
            {items.map((hit) => (
              <CommandItem
                key={`${hit.kind}:${hit.id}`}
                value={`${hit.kind}:${hit.id}`}
                onSelect={() => {
                  close();
                  router.push(hrefFor(hit));
                }}
                className="items-start py-2"
              >
                <Icon strokeWidth={1.5} className="mt-px" />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">
                    {kind === "problem" && hit.snippet ? (
                      <span className="mr-2 font-mono font-normal text-12 text-gray-10 tabular-nums">
                        {hit.snippet.replace("#", "")}
                      </span>
                    ) : null}
                    <Highlighted text={hit.title} query={query} />
                  </span>
                  {hit.snippet && kind !== "problem" ? (
                    <span
                      className={
                        kind === "code"
                          ? "truncate font-mono text-12 text-gray-11"
                          : "line-clamp-2 text-12 text-gray-11"
                      }
                    >
                      <Highlighted text={hit.snippet} query={query} />
                    </span>
                  ) : null}
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        );
      })}
    </>
  );
}
