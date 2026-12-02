"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  type SendEmailCodeResult,
  sendEmailCode,
  type VerifyEmailCodeResult,
  verifyEmailCode,
} from "./email-code-actions";
import { CODE_LENGTH } from "./email-code-config";
import {
  type EmailCodeAction,
  type EmailCodeState,
  emailCodeReducer,
  initialEmailCodeState,
  resendSecondsLeft,
} from "./email-code-state";
import { InviteOnlyNotice } from "./invite-only-notice";
import { emailCodeNotice } from "./login-view";

const ERROR_ID = "email-code-error";

/**
 * Email code (ADR 0018): email entry, then the 6-digit code in place. Both steps are server
 * actions; a correct code signs in server-side and this loads `next` as a new page.
 * `disabled`: another sign-in (Google) is under way.
 */
export function EmailCodeForm({ next, disabled = false }: { next?: string; disabled?: boolean }) {
  const [state, setState] = useState<EmailCodeState>(initialEmailCodeState);
  // The latest state, so a handler can tell whether its action started a request.
  const stateRef = useRef(state);
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState(() => Date.now());

  function act(action: EmailCodeAction): { before: EmailCodeState; after: EmailCodeState } {
    const before = stateRef.current;
    const after = emailCodeReducer(before, action);
    stateRef.current = after;
    setState(after);
    return { before, after };
  }

  async function send(action: EmailCodeAction) {
    // The countdown pauses on the email step; back on the code step it must not show a stale time.
    setNow(Date.now());
    const { before, after } = act(action);
    if (before.pending || after.pending !== "send") return;
    const result = await sendEmailCode(after.email.trim()).catch(
      (): SendEmailCodeResult => ({ kind: "error" }),
    );
    const at = Date.now();
    setNow(at);
    act({ type: "send_result", result, now: at });
    // The code field (new, or after a resend) is where the eye goes next.
    if (result.kind === "sent") window.requestAnimationFrame(() => codeRef.current?.focus());
  }

  async function verify() {
    const { before, after } = act({ type: "verify" });
    if (before.pending || after.pending !== "verify") return;
    const result = await verifyEmailCode(after.email.trim(), after.code, next).catch(
      (): VerifyEmailCodeResult => ({ kind: "error" }),
    );
    act({ type: "verify_result", result });
    // A full page load, like the Google callback's redirect: the app starts fresh with the new
    // session, and nothing from the Demo or a previous account stays in client memory.
    if (result.kind === "ok") window.location.assign(result.next);
  }

  // The resend countdown ticks only while it runs.
  const waiting = state.step === "code" && state.resendAt > now;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [waiting]);

  // A wrong code stays in the field, selected, so typing replaces it.
  useEffect(() => {
    if (state.result?.kind === "wrong_code") codeRef.current?.select();
  }, [state.result]);

  const notice = state.result ? emailCodeNotice(state.result) : null;
  const error = notice?.kind === "error" ? notice.message : null;
  const busy = disabled || state.pending !== null;
  const secondsLeft = resendSecondsLeft(state, now);

  const errorText = error ? (
    <p id={ERROR_ID} role="alert" className="text-13 text-danger">
      {error}
    </p>
  ) : null;

  if (state.step === "email") {
    return (
      <form
        noValidate
        data-email-code="email"
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send({ type: "send", now: Date.now() });
        }}
      >
        <div className="flex flex-col gap-1">
          <Label htmlFor="login-email">Email</Label>
          <Input
            ref={emailRef}
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={state.email}
            onChange={(event) => act({ type: "email_changed", email: event.target.value })}
            readOnly={state.pending !== null}
            aria-invalid={state.result?.kind === "invalid_email" || undefined}
            aria-describedby={error ? ERROR_ID : undefined}
          />
        </div>
        {errorText}
        <Button type="submit" disabled={busy}>
          {state.pending === "send" ? "Sending…" : "Continue with email"}
        </Button>
        {notice?.kind === "not_allowed" ? <InviteOnlyNotice /> : null}
      </form>
    );
  }

  return (
    <form
      noValidate
      data-email-code="code"
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void verify();
      }}
    >
      <p className="text-13 text-gray-11">
        We sent a code to <b className="font-medium text-gray-12">{state.email.trim()}</b>
      </p>
      <div className="flex flex-col gap-1">
        <Label htmlFor="login-code">Code</Label>
        <Input
          ref={codeRef}
          id="login-code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern={`[0-9]{${CODE_LENGTH}}`}
          maxLength={CODE_LENGTH}
          autoFocus
          value={state.code}
          onChange={(event) => {
            const { after } = act({ type: "code_changed", code: event.target.value });
            if (after.code.length === CODE_LENGTH) void verify();
          }}
          readOnly={state.pending !== null}
          aria-invalid={state.result?.kind === "wrong_code" || undefined}
          aria-describedby={error ? ERROR_ID : undefined}
          className="h-10 text-center font-mono sm:text-16"
        />
      </div>
      {errorText}
      <Button type="submit" disabled={busy || state.code.length !== CODE_LENGTH}>
        {state.pending === "verify" ? "Logging in…" : "Continue"}
      </Button>
      {notice?.kind === "not_allowed" ? <InviteOnlyNotice /> : null}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => {
            act({ type: "use_different_email" });
            // The email field mounts with the next render.
            window.requestAnimationFrame(() => emailRef.current?.focus());
          }}
        >
          Use a different email
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy || secondsLeft > 0}
          onClick={() => void send({ type: "resend", now: Date.now() })}
        >
          {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : "Resend code"}
        </Button>
      </div>
    </form>
  );
}
