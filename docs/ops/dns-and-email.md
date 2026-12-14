# DNS and email records (leetlog.dev)

Templates for `docs/runbook-launch.md` steps 3.1 and 6. Where a provider shows different values, the provider wins. Replace `<...>` placeholders.

## Website (Vercel)

| Type | Name | Value | Notes |
|---|---|---|---|
| A | `@` | `76.76.21.21` | apex; use the value Vercel shows in Project, Settings, Domains |
| CNAME | `www` | `cname.vercel-dns.com` | Vercel redirects `www` to the apex when the apex is primary |

If your registrar cannot put an A record on the apex, move DNS to a provider that can (Cloudflare, Vercel DNS). If you use Cloudflare, set the proxy to "DNS only" for these records.

## Email (live setup)

DNS at GoDaddy. Receiving: ImprovMX. Sending: Resend. Inbox: Gmail.

```mermaid
flowchart LR
  A[Sender] -->|MX| I[ImprovMX] -->|forward| G[Gmail]
  G -->|Send mail as, SMTP| R[Resend] -->|DKIM leetlog.dev| B[Recipient]
```

| Piece | Where | Notes |
|---|---|---|
| DNS | GoDaddy, leetlog.dev, DNS | links dashboard: GoDaddy |
| Aliases | ImprovMX | `support@`, `info@`, `noreply@` → owner's Gmail; no catch-all |
| Sending | Resend, domain `leetlog.dev`, region EU | key `RESEND_API_KEY` (sending access, `leetlog.dev` only) |
| Replying | Gmail, Konten und Import, Send mail as | SMTP `smtp.resend.com:465` SSL, user `resend`, password: API key |

### Records

| Type | Name | Value | Purpose |
|---|---|---|---|
| MX | `@` | `mx1.improvmx.com` (10), `mx2.improvmx.com` (20) | receiving |
| TXT | `@` | `v=spf1 include:spf.improvmx.com ~all` | apex SPF; one SPF record only, merge new `include:`s |
| TXT | `resend._domainkey` | DKIM key from Resend | DKIM, aligns DMARC for `@leetlog.dev` |
| as Resend shows | `send` | values from Resend | Resend return path and its SPF |
| TXT | `_dmarc` | `v=DMARC1; p=quarantine; adkim=r; aspf=r; rua=mailto:dmarc_rua@onsecureserver.net;` | GoDaddy default; unaligned mail goes to spam |

Resend's dashboard wins over this table: its records changed once already.

### Check

- `dig +short MX leetlog.dev`, `dig +short TXT resend._domainkey.leetlog.dev`
- Gmail: write as `support@` to another account; "Show original": SPF, DKIM, DMARC = PASS.

### Gotchas

| Symptom | Fix |
|---|---|
| Gmail: "Die Einrichtung dieses Kontos konnte nicht abgeschlossen werden" | SMTP user must be literally `resend` |
| No "Von" line in Gmail | address not confirmed yet; click the link in the confirmation mail |
| Two SPF records on `@` | merge them; two break both |

## Supabase values to paste

| Setting | Value |
|---|---|
| Site URL | `https://leetlog.dev` |
| Redirect URL (production) | `https://leetlog.dev/auth/callback` |
| Redirect URLs (previews and the Test project only) | `https://*-<vercel-team-slug>.vercel.app/auth/callback` |
| Google OAuth redirect URI (Google Cloud, per Supabase project) | `https://<project-ref>.supabase.co/auth/v1/callback` |
| Google Authorized JavaScript origin (ID-token button) | `https://leetlog.dev` |
| SMTP sender | `noreply@leetlog.dev` |
