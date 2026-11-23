# DNS and email records (leetlog.dev)

Templates for `docs/runbook-launch.md` steps 3.1 and 6. Where a provider shows different values, the provider wins. Replace `<...>` placeholders.

## Website (Vercel)

| Type | Name | Value | Notes |
|---|---|---|---|
| A | `@` | `76.76.21.21` | apex; use the value Vercel shows in Project, Settings, Domains |
| CNAME | `www` | `cname.vercel-dns.com` | Vercel redirects `www` to the apex when the apex is primary |

If your registrar cannot put an A record on the apex, move DNS to a provider that can (Cloudflare, Vercel DNS). If you use Cloudflare, set the proxy to "DNS only" for these records.

## Email sending (Resend / Postmark / SES)

Add the domain at the provider; it prints the exact DKIM records. The shape is:

| Type | Name | Value | Purpose |
|---|---|---|---|
| TXT | `@` | `v=spf1 include:<provider-spf-domain> ~all` | SPF: one SPF record per domain. If you already have one, merge the `include:` into it |
| CNAME or TXT | `<selector>._domainkey` | the DKIM value the provider shows | DKIM (often 1 to 3 records) |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@leetlog.dev; fo=1` | DMARC, start in monitoring mode |

Tighten DMARC once the reports are clean: `p=quarantine`, later `p=reject`.

If the provider uses a custom return-path subdomain (`send.leetlog.dev`), add its MX and SPF records as shown.

Verify with `dig +short TXT leetlog.dev`, `dig +short TXT _dmarc.leetlog.dev`, then send a test mail to a Gmail address and use "Show original" to confirm SPF, DKIM and DMARC all say PASS.

## Support inbox

`support@leetlog.dev` needs MX records (a mailbox provider) or a forwarding alias at your DNS or email host. Do not add MX records for the sending provider's subdomain to the apex. Test by writing to it from another account.

## Supabase values to paste

| Setting | Value |
|---|---|
| Site URL | `https://leetlog.dev` |
| Redirect URL (production) | `https://leetlog.dev/auth/callback` |
| Redirect URLs (previews and the Test project only) | `https://*-<vercel-team-slug>.vercel.app/auth/callback` |
| Google OAuth redirect URI (Google Cloud, per Supabase project) | `https://<project-ref>.supabase.co/auth/v1/callback` |
| SMTP sender | `noreply@leetlog.dev` |
