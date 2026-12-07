"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { switchToPersona } from "./actions";

type PersonaOption = { name: string; email: string; plan: string };

/** One click per persona; on success the action redirects, so only a failure returns. */
export function PersonaSwitcher({ personas }: { personas: PersonaOption[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [target, setTarget] = useState<string | null>(null);

  const choose = (email: string) =>
    start(async () => {
      setTarget(email);
      setError(null);
      const result = await switchToPersona(email);
      setError(result.error);
      setTarget(null);
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {personas.map((persona) => (
          <Button
            key={persona.email}
            data-persona={persona.email}
            disabled={pending}
            onClick={() => choose(persona.email)}
          >
            {persona.name}
            <span className="text-12 text-fg-muted">
              {target === persona.email ? "…" : persona.plan}
            </span>
          </Button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-13 text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
