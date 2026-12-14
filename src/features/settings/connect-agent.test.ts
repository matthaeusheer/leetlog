import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  CONNECT_DESCRIPTION,
  CONNECT_FINISH,
  CONNECT_TRY,
  ConnectAgentCard,
} from "./connect-agent";

const URL = "https://leetlog.dev/api/mcp";
const html = renderToStaticMarkup(createElement(ConnectAgentCard, { url: URL }));
const summary = html.slice(html.indexOf("<summary"), html.indexOf("</summary>"));

describe("Connect an Agent card", () => {
  it("shows the title and the one-line description while collapsed", () => {
    expect(summary).toContain("Connect an Agent (MCP)");
    expect(CONNECT_DESCRIPTION).toMatch(/^Chat with LeetLog\./);
    expect(summary).toContain(CONNECT_DESCRIPTION);
    expect(summary).not.toContain(URL);
  });

  it("gives this site's address and a ready Claude Code command", () => {
    expect(html).toContain(URL);
    expect(html).toContain(`claude mcp add --scope user --transport http leetlog ${URL}`);
  });

  it("copies the address and the command with a button each", () => {
    expect(html).toContain('aria-label="Copy address"');
    expect(html).toContain('aria-label="Copy command"');
    // The address is text, not a code block.
    expect(html).not.toMatch(/<code[^>]*>https:/);
  });

  it("ends with an example question", () => {
    expect(html).toContain(CONNECT_TRY);
  });

  it("covers the Claude app, Claude Code and any other client, and how to revoke", () => {
    for (const client of ["Claude (app, desktop, web)", "Claude Code", "Other MCP clients"]) {
      expect(html).toContain(client);
    }
    expect(html).toContain("Add custom connector");
    expect(CONNECT_FINISH).toContain("Account → Connected agents");
  });
});
