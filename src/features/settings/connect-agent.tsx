import { ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/card";

type ConnectPath = {
  client: string;
  steps: readonly string[];
  command?: (url: string) => string;
  /** The client's own guide (scripts/check-links.mjs keeps these alive). */
  guide: { label: string; href: string };
};

/** How each kind of Agent client adds LeetLog's MCP server (docs/concepts/mcp.md). */
export const CONNECT_STEPS: readonly ConnectPath[] = [
  {
    client: "Claude (app, desktop, web)",
    steps: ["Settings", "Connectors", "Add custom connector", "paste the address", "Connect"],
    guide: {
      label: "Claude's guide to custom connectors",
      href: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
    },
  },
  {
    client: "Claude Code",
    steps: ["Run the command", "/mcp", "leetlog", "Authenticate"],
    command: (url) => `claude mcp add --scope user --transport http leetlog ${url}`,
    guide: { label: "Claude Code's MCP guide", href: "https://code.claude.com/docs/en/mcp" },
  },
  {
    client: "Other MCP clients",
    steps: ["Add a remote (HTTP) MCP server with the address", "sign in when asked"],
    guide: { label: "About MCP", href: "https://modelcontextprotocol.io" },
  },
];

export const CONNECT_DESCRIPTION =
  "Instructions to connect Claude or another MCP client to your LeetLog.";

/** What every path ends with. */
export const CONNECT_FINISH =
  "Your browser opens LeetLog: log in and Allow. Revoke access any time under Account → Connected agents.";

export const CONNECT_TRY = "Then ask, for example: “Read my Hash Map template and suggest links.”";

/** Collapsed by default, like Install app above it. `url`: this site's MCP address. */
export function ConnectAgentCard({ url, className }: { url: string; className?: string }) {
  return (
    <Card className={className}>
      <details className="group bg-card-body">
        <summary className="flex cursor-pointer list-none items-start justify-between gap-4 rounded-card p-6 group-open:pb-4 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-col gap-1">
            <span className="font-semibold text-16 text-gray-12 tracking-tight">
              Connect an agent (MCP)
            </span>
            <span className="text-14 text-gray-11">{CONNECT_DESCRIPTION}</span>
          </span>
          <ChevronDown
            aria-hidden
            className="mt-1 size-4 shrink-0 text-gray-10 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
            strokeWidth={1.5}
          />
        </summary>
        <div className="flex flex-col gap-4 px-6 pb-6 text-14">
          <div className="flex flex-col gap-1">
            <span className="font-medium text-gray-12">Address</span>
            <code className="select-all break-all rounded-control bg-gray-3 px-2 py-1 font-mono text-13 text-gray-12">
              {url}
            </code>
          </div>
          <dl className="flex flex-col gap-3">
            {CONNECT_STEPS.map(({ client, steps, command, guide }) => (
              <div key={client} className="flex flex-col gap-1">
                <dt className="font-medium text-gray-12">{client}</dt>
                {command ? (
                  <dd>
                    <code className="block select-all break-words rounded-control bg-gray-3 px-2 py-1 font-mono text-13 text-gray-12">
                      {command(url)}
                    </code>
                  </dd>
                ) : null}
                <dd className="text-gray-11">{steps.join(" → ")}</dd>
                <dd>
                  <a
                    href={guide.href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent-text underline underline-offset-2"
                  >
                    {guide.label}
                  </a>
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-gray-11">{CONNECT_FINISH}</p>
          <p className="text-gray-11">{CONNECT_TRY}</p>
        </div>
      </details>
    </Card>
  );
}
