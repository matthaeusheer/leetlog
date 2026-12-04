# Agents reach LeetLog through an MCP server, signed in with Supabase's OAuth server

Status: accepted.

## Context

The owner wants an Agent (Claude in the app or Claude Code) to read and change their log: discuss a Template, extend it after a new Problem ("visited becomes a map from original to clone"), link it, and find links not made yet. The Agent must sign in as the user, like any login, with no keys to copy.

## Decision

| Part | Choice |
|---|---|
| Protocol | MCP, Streamable HTTP, stateless, JSON responses, at `/api/mcp` |
| Sign-in | Supabase Auth's OAuth 2.1 server, dynamic client registration, PKCE |
| Origin | LeetLog fronts the authorization server: metadata, `/oauth/authorize`, `/api/oauth/token`, `/api/oauth/register` on its own origin, passed on to Supabase |
| Consent | Our page `/oauth/consent`: signed-in, allowlisted, never the Demo |
| Token check | Only tokens issued to an OAuth client (`client_id`); every request asks Auth (`getUser`), so a revoked Connection stops at once |
| Data access | The Agent's token is the user's: RLS, the Problem limit and text limits apply unchanged |
| Writes | Partial patches. Templates and Patterns need the `version` read before (as the Editor does), so an edit in the app is never overwritten |
| Updates, deletes, unlink | Marked destructive, so the client asks the user first |
| Revoking | Account page lists Connected agents with Revoke; the card shows only where the OAuth server is on |
| Plans | Every Plan |
| Out | Library, Settings, billing, export, Topic changes |

```mermaid
sequenceDiagram
  participant C as Agent client
  participant L as LeetLog
  participant S as Supabase Auth
  C->>L: POST /api/mcp (no token)
  L-->>C: 401, resource metadata
  C->>L: register, then /oauth/authorize (PKCE)
  L->>S: authorize
  S-->>L: authorization_id
  L-->>C: browser to /oauth/consent
  Note over L: user signs in, Allow
  L->>S: approve
  S-->>C: code to the client's callback
  C->>L: /api/oauth/token
  L->>S: token
  C->>L: POST /api/mcp (Bearer)
```

## Considered options

- **Supabase's endpoints directly.** Simplest, but the local stack's URL (`127.0.0.1`) is unreachable from another machine and its consent redirect follows the Site URL. Fronting keeps one origin everywhere.
- **Personal access tokens.** No OAuth, but the user copies a secret into config, and the Claude app needs OAuth anyway.
- **Our own OAuth server.** Full control, but a security-critical component to own.
- **A model inside LeetLog.** ADR 0016 rejected one for links; this does not conflict: the model is the user's own client, and LeetLog's suggestions stay local.

## Consequences

- Production needs the OAuth server switched on in the Supabase dashboard (runbook).
- Test stays behind Vercel Authentication: reach it with Claude Code and the bypass header; the Claude app only against Production.
- The tools call the same domain helpers as the Server Actions (`insertLinks`, `exampleRows`, `saveProblemWithAttempt`, the ranker); moving all Server Actions behind one service layer is left for later.
- No revision history: a wrong edit by an Agent is undone by hand. Worth revisiting.
- How to connect: [docs/concepts/mcp.md](../concepts/mcp.md).
