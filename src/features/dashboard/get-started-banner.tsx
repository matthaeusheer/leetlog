"use client";

import Link from "next/link";
import { useSpotlight } from "@/components/shell/spotlight";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spotlight } from "@/components/ui/spotlight";
import { type SpotlightTarget, spotlightsCreateFirstLog } from "@/lib/spotlight";

type Action = { label: string; target: SpotlightTarget };

const primary: Action = { label: "Create your first log", target: "/tracker" };
const secondary: Action[] = [
  { label: "Write a template", target: "/templates" },
  { label: "Add a pattern", target: "/patterns" },
];

/**
 * The Get-started banner (GLOSSARY.md) above the empty Dashboard: a quiet orange surface, the
 * welcome, and the actions below it. "Create your first log" and "Import from LeetCode /
 * NeetCode" are spotlit on arrival. Import opens the Import page; the other actions do not
 * navigate: each spotlights its page's nav item (phones: the menu button), so the user learns
 * where it lives.
 */
export function GetStartedBanner() {
  const spotlight = useSpotlight();
  const spotlit = !!spotlight && spotlightsCreateFirstLog(spotlight);
  const button = ({ label, target }: Action, variant: "primary" | "secondary") => (
    <Button key={target} variant={variant} onClick={() => spotlight?.point(target)}>
      {label}
    </Button>
  );
  return (
    <Card className="flex flex-col gap-3 border-get-started-border bg-get-started p-4">
      <h2 className="font-semibold text-16 text-fg tracking-tight">Welcome to LeetLog!</h2>
      {/* The two secondary actions wrap as one, so a narrow banner breaks after the primary. */}
      <div className="flex flex-wrap items-center gap-2">
        {/* One Spotlight round both ways to start, so neither sits under the other's dim. */}
        <span className="flex w-full flex-col gap-2 rounded-control sm:w-auto sm:flex-row sm:items-center">
          {button(primary, "primary")}
          <span className="hidden text-13 text-gray-11 sm:inline">or</span>
          <Button variant="secondary" asChild>
            <Link href="/import">Import from LeetCode / NeetCode</Link>
          </Button>
          {spotlit ? <Spotlight /> : null}
        </span>
        <span aria-hidden className="mx-1 hidden h-5 w-px bg-get-started-border sm:block" />
        <div className="flex flex-wrap items-center gap-2">
          {secondary.map((action) => button(action, "secondary"))}
        </div>
      </div>
    </Card>
  );
}
