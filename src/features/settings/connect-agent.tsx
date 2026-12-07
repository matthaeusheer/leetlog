import { CopyButton } from "@/components/ui/copy-button";
import { CommandLine, SetupCard, SetupSection, SetupVisual, StepPath } from "./setup-card";
import { SETUP_CARDS } from "./setup-links";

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
      label: "Guide",
      href: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
    },
  },
  {
    client: "Claude Code",
    steps: ["Run the command", "/mcp", "leetlog", "Authenticate"],
    command: (url) => `claude mcp add --scope user --transport http leetlog ${url}`,
    guide: { label: "Guide", href: "https://code.claude.com/docs/en/mcp" },
  },
  {
    client: "Other MCP clients",
    steps: ["Add a remote (HTTP) MCP server with the address", "sign in when asked"],
    guide: { label: "About MCP", href: "https://modelcontextprotocol.io" },
  },
];

export const CONNECT_DESCRIPTION =
  "Chat with LeetLog. Claude or any MCP client reads your log, talks your Templates through with you and saves what you learned.";

/** What every path ends with. */
export const CONNECT_FINISH =
  "Your browser opens LeetLog: log in and Allow. Revoke access any time under Account → Connected agents.";

export const CONNECT_TRY = "Read my Hash Map template and suggest links.";

/** A short chat: the example question, and the Agent reading LeetLog to answer it. */
function Chat() {
  return (
    <div className="flex w-full flex-col gap-2 text-12">
      <p className="ml-auto max-w-48 rounded-card bg-element-hover px-3 py-2 text-fg">
        {CONNECT_TRY}
      </p>
      <span className="inline-flex h-5 w-fit items-center gap-1 rounded-chip border border-line bg-canvas px-2 font-mono text-fg-muted">
        leetlog · get_template
      </span>
      <span className="flex flex-col gap-1">
        <span className="h-2 w-full rounded-full bg-element-hover" />
        <span className="h-2 w-5/6 rounded-full bg-element-hover" />
        <span className="h-2 w-2/3 rounded-full bg-element-hover" />
      </span>
    </div>
  );
}

/** Collapsed by default, like Install App above it. `url`: this site's MCP address. */
export function ConnectAgentCard({ url, className }: { url: string; className?: string }) {
  return (
    <SetupCard
      id={SETUP_CARDS.connectAgent}
      title="Connect an Agent (MCP)"
      description={CONNECT_DESCRIPTION}
      visual={
        <SetupVisual>
          <Chat />
        </SetupVisual>
      }
      className={className}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium text-fg">Address</span>
        <span className="flex min-w-0 items-center gap-1">
          <span className="select-all break-all text-fg">{url}</span>
          <CopyButton text={url} label="Copy address" />
        </span>
      </div>
      {CONNECT_STEPS.map(({ client, steps, command, guide }) => (
        <SetupSection key={client} name={client} guide={guide}>
          {command ? <CommandLine command={command(url)} /> : null}
          <StepPath steps={steps} />
        </SetupSection>
      ))}
      <div className="flex flex-col gap-1 text-13 text-fg-muted">
        <p>{CONNECT_FINISH}</p>
        <p>Then ask, for example: “{CONNECT_TRY}”</p>
      </div>
    </SetupCard>
  );
}
