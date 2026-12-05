"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { revokeAgent } from "./actions";

export type ConnectedAgent = { clientId: string; name: string; since: string };

/** The Account page's list of Connections, each with Revoke. */
export function ConnectedAgents({ agents }: { agents: ConnectedAgent[] }) {
  const [pending, startTransition] = useTransition();
  const [revoking, setRevoking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!agents.length) return null;

  const revoke = (clientId: string) => {
    setRevoking(clientId);
    setError(null);
    startTransition(async () => {
      const result = await revokeAgent(clientId);
      if (!result.ok) setError(result.error);
      setRevoking(null);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col divide-y divide-gray-5 rounded-control border border-gray-6">
        {agents.map((agent) => (
          <li key={agent.clientId} className="flex items-center justify-between gap-3 px-3 py-2">
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-medium text-14 text-gray-12">{agent.name}</span>
              <span className="text-12 text-gray-11">Since {agent.since}</span>
            </div>
            <Button
              variant="danger"
              size="sm"
              disabled={pending}
              onClick={() => revoke(agent.clientId)}
            >
              {revoking === agent.clientId ? "Revoking…" : "Revoke"}
            </Button>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="text-13 text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
