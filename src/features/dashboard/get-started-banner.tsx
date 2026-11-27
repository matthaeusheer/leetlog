"use client";

import { useSpotlight } from "@/components/shell/spotlight";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { SpotlightTarget } from "@/lib/spotlight";

const ACTIONS: { label: string; target: SpotlightTarget; primary?: boolean }[] = [
  { label: "Create your first log", target: "/tracker", primary: true },
  { label: "Write a template", target: "/templates" },
  { label: "Add a pattern", target: "/patterns" },
];

/**
 * The Get-started banner (GLOSSARY.md) above the empty Dashboard: a quiet orange surface, the
 * welcome, and the actions below it. An action does not navigate: it spotlights that page's nav
 * item (phones: the menu button), so the user learns where it lives.
 */
export function GetStartedBanner() {
  const spotlight = useSpotlight();
  return (
    <Card className="flex flex-col gap-3 border-get-started-border bg-get-started p-4">
      <h2 className="font-semibold text-16 text-gray-12 tracking-tight">Welcome to LeetLog!</h2>
      <div className="flex flex-wrap items-center gap-2">
        {ACTIONS.map((action) => (
          <Button
            key={action.target}
            variant={action.primary ? "primary" : "secondary"}
            onClick={() => spotlight?.point(action.target)}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
