"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { allowAgent, denyAgent } from "./actions";

/** Allow / Deny on the consent page. Both leave for the Agent's callback; a failure stays here. */
export function ConsentButtons({ authorizationId }: { authorizationId: string }) {
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<"allow" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decide = (allow: boolean) => {
    setChoice(allow ? "allow" : "deny");
    setError(null);
    startTransition(async () => {
      const result = await (allow ? allowAgent : denyAgent)(authorizationId);
      // Success redirects away; only a failure comes back.
      if (result && !result.ok) setError(result.error);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <p role="alert" className="rounded-control bg-danger-subtle px-3 py-2 text-13 text-danger">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Button disabled={pending} onClick={() => decide(false)}>
          {pending && choice === "deny" ? "Denying…" : "Deny"}
        </Button>
        <Button variant="primary" disabled={pending} onClick={() => decide(true)}>
          {pending && choice === "allow" ? "Allowing…" : "Allow"}
        </Button>
      </div>
    </div>
  );
}
