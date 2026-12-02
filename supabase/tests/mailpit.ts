/**
 * Reads the emails the local Supabase stack "sent" from Mailpit's HTTP API. Shared by the
 * database tests and the E2E suite. `MAILPIT_URL` overrides the local default (config.toml
 * `[local_smtp] port`); `pnpm test:db` and `pnpm e2e` export it from `supabase status`.
 */
export const mailpitUrl = (): string => process.env.MAILPIT_URL || "http://127.0.0.1:55324";

export type MailpitMessage = {
  ID: string;
  Subject: string;
  Created: string;
  To: { Address: string }[];
};

/** The messages sent to exactly this address, newest first. */
export async function messagesTo(email: string): Promise<MailpitMessage[]> {
  const address = email.trim().toLowerCase();
  const query = new URLSearchParams({ query: `to:"${address}"`, limit: "50" });
  const response = await fetch(`${mailpitUrl()}/api/v1/search?${query}`);
  if (!response.ok) throw new Error(`Mailpit search failed: ${response.status}`);
  const { messages } = (await response.json()) as { messages: MailpitMessage[] };
  // `to:` matches substrings; keep exact recipients only.
  return messages.filter((m) => m.To.some((to) => to.Address.toLowerCase() === address));
}

/** The 6-digit Email code in a message: from the subject, else from the body text. */
async function codeIn(message: MailpitMessage): Promise<string | null> {
  const inSubject = message.Subject.match(/\b(\d{6})\b/);
  if (inSubject) return inSubject[1];
  const response = await fetch(`${mailpitUrl()}/api/v1/message/${message.ID}`);
  if (!response.ok) return null;
  const { Text } = (await response.json()) as { Text: string };
  return Text.match(/\b(\d{6})\b/)?.[1] ?? null;
}

/**
 * Waits for the newest Email code sent to `email` (optionally only one sent after `since`) and
 * returns its 6 digits. Throws after `timeoutMs`.
 */
export async function latestEmailCode(
  email: string,
  { since, timeoutMs = 10_000 }: { since?: Date; timeoutMs?: number } = {},
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const [newest] = (await messagesTo(email)).filter(
      (m) => !since || Date.parse(m.Created) >= since.getTime(),
    );
    const code = newest && (await codeIn(newest));
    if (code) return code;
    if (Date.now() > deadline) throw new Error(`No Email code for ${email} in Mailpit`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
