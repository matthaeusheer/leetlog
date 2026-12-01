"use client";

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
 * welcome, and the actions below it. "Create your first log" is spotlit on arrival. An action
 * does not navigate: it spotlights that page's nav item (phones: the menu button), so the user
 * learns where it lives.
 */
export function GetStartedBanner() {
  const spotlight = useSpotlight();
  const button = ({ label, target }: Action, variant: "primary" | "secondary") => (
    <Button key={target} variant={variant} onClick={() => spotlight?.point(target)}>
      {label}
      {/* On every visit, until an action hands the Spotlight to a nav item. */}
      {variant === "primary" && spotlight && spotlightsCreateFirstLog(spotlight) ? (
        <Spotlight />
      ) : null}
    </Button>
  );
  return (
    <Card className="flex flex-col gap-3 border-get-started-border bg-get-started p-4">
      <h2 className="font-semibold text-16 text-gray-12 tracking-tight">Welcome to LeetLog!</h2>
      {/* The two secondary actions wrap as one, so a narrow banner breaks after the primary. */}
      <div className="flex flex-wrap items-center gap-2">
        {button(primary, "primary")}
        <div className="flex flex-wrap items-center gap-2">
          {secondary.map((action) => button(action, "secondary"))}
        </div>
      </div>
    </Card>
  );
}
