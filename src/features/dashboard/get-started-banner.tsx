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
 * welcome, and the actions below it: "Create your first log" (spotlit on arrival), "or", then
 * "Import from LeetCode / NeetCode", which opens the Import page, and the other actions, which
 * do not navigate: each spotlights its page's nav item (phones: the menu button), so the user
 * learns where it lives.
 */
export function GetStartedBanner() {
  const spotlight = useSpotlight();
  const spotlit = !!spotlight && spotlightsCreateFirstLog(spotlight);
  const button = ({ label, target }: Action, variant: "primary" | "secondary") => (
    <Button key={target} variant={variant} onClick={() => spotlight?.point(target)}>
      {label}
      {target === primary.target && spotlit ? <Spotlight /> : null}
    </Button>
  );
  return (
    <Card className="flex flex-col gap-3 border-get-started-border bg-get-started p-4">
      <h2 className="font-semibold text-16 text-fg tracking-tight">Welcome to LeetLog!</h2>
      {/* The secondary actions wrap as one, so a narrow banner breaks after "or". */}
      <div className="flex flex-wrap items-center gap-2">
        {button(primary, "primary")}
        <span className="text-13 text-fg-muted">or</span>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" asChild>
            <Link href="/import">Import from LeetCode / NeetCode</Link>
          </Button>
          {secondary.map((action) => button(action, "secondary"))}
        </div>
      </div>
    </Card>
  );
}
