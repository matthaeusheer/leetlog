# MCP server

- Agents read and change the log at `<site>/api/mcp`. Why and how: [ADR 0019](../adr/0019-mcp-server-with-supabase-oauth.md).
- Sign-in: OAuth in the browser, once per client. Same account rules as a Login (allowlist, never the Demo).
- Users: Settings → Connect an Agent (address and steps per client); FAQ has the short version.
- Revoke: Account page, Connected agents.
- Return addresses: only localhost or known hosted clients (Claude); others are refused at registration, on the consent page and in Allow (ADR 0019).

## Connect

| Environment | Client | Command / step |
|---|---|---|
| Local (agent VM) | Claude Code on your laptop | `ssh -N -L <port>:localhost:<port> agent-vm`, then `claude mcp add --scope user --transport http leetlog-local http://localhost:<port>/api/mcp` |
| Test | Claude Code | `claude mcp add --transport http leetlog-test https://test.leetlog.dev/api/mcp --header "x-vercel-protection-bypass: <VERCEL_AUTOMATION_BYPASS_SECRET>"` |
| Production | Claude app | Settings, Connectors, Add custom connector, `https://leetlog.dev/api/mcp` |
| Production | Claude Code | `claude mcp add --transport http leetlog https://leetlog.dev/api/mcp` |

- Then `/mcp` in Claude Code, Authenticate: the browser opens the consent page.
- Claude Code sends tokens only over HTTPS or to `localhost`: hence the SSH tunnel for the agent VM.
- Local from another machine: start the dev server with `NEXT_PUBLIC_SUPABASE_URL=http://100.92.170.15:55321`, else the browser looks for Supabase on its own `127.0.0.1`. Sign in with the dev form (a persona); Google sign-in only works on `localhost`.
- Test in the Claude app: not possible (Vercel Authentication; the app sends no headers).

## Tools

| Group | Tools | Notes |
|---|---|---|
| Read | `list_topics`, `list_items`, `search`, `get_template`, `get_pattern`, `get_problem`, `get_attempt` | `get_template`, `get_pattern`, `get_problem` include links; Templates their code examples, Problems their Attempts + Submission summaries; `get_attempt`: Submissions in full (code, failing test). Submissions: read only |
| Create | `create_template`, `create_pattern`, `add_code_example`, `log_attempt`, `link` | |
| Change | `update_template`, `update_pattern`, `update_code_example`, `update_problem`, `update_attempt`, `unlink` | Partial; Templates and Patterns need `version` from `get_*`. Marked destructive: the client asks first |
| Delete | `delete_template`, `delete_pattern`, `delete_problem`, `delete_attempt`, `delete_code_example` | Marked destructive |
| Discover | `suggest_links`, `find_gaps` | The local ranker (ADR 0016); Gaps per [glossary](../../GLOSSARY.md#agents) |

## Endpoints

| Path | Does |
|---|---|
| `/api/mcp` | MCP (POST). 401 + `WWW-Authenticate` without a Connection's token (`client_id` claim) |
| `/.well-known/oauth-protected-resource` | Names LeetLog as the authorization server |
| `/.well-known/oauth-authorization-server` | Supabase's metadata, endpoints rewritten to LeetLog |
| `/oauth/authorize` | Starts the request at Supabase, sends the browser to the consent page |
| `/oauth/consent` | Allow / Deny (signed in) |
| `/api/oauth/register`, `/api/oauth/token` | Passed on to Supabase |

## Switch on per environment

| Environment | Step |
|---|---|
| Local | `supabase/config.toml`, `[auth.oauth_server]` (on); restart the stack |
| Test, Production | Supabase dashboard, Authentication, OAuth Server: enable, dynamic registration on, authorization path `/oauth/consent` |
