import type { SendEmailCodeResult, VerifyEmailCodeResult } from "./email-code-actions";

/** The email block on /login (Email code, ADR 0018): email entry, then code entry in place. */
export type EmailCodeState = {
  step: "email" | "code";
  email: string;
  code: string;
  /** The request in flight; every button is disabled while it runs. */
  pending: "send" | "verify" | null;
  /** The last request's result, for `emailCodeNotice`. */
  result: SendEmailCodeResult | VerifyEmailCodeResult | null;
  /** When "Resend code" becomes available (epoch ms). */
  resendAt: number;
  /** The address the last code went to, normalised. */
  sentTo: string;
};

/** `now` comes with the action, so the reducer stays pure. */
export type EmailCodeAction =
  | { type: "email_changed"; email: string }
  | { type: "send"; now: number }
  | { type: "send_result"; result: SendEmailCodeResult; now: number }
  | { type: "resend"; now: number }
  | { type: "code_changed"; code: string }
  | { type: "verify" }
  | { type: "verify_result"; result: VerifyEmailCodeResult }
  | { type: "use_different_email" };

/** The client's wait before "Resend code" (Supabase's own limit is the same, ADR 0018). */
export const RESEND_COOLDOWN_MS = 60_000;

export const CODE_LENGTH = 6;

/** The same format check as the server, so an obvious typo gets an error before any request. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const initialEmailCodeState: EmailCodeState = {
  step: "email",
  email: "",
  code: "",
  pending: null,
  result: null,
  resendAt: 0,
  sentTo: "",
};

const normalize = (email: string) => email.trim().toLowerCase();

/** Whole seconds until "Resend code" is available, 0 once it is. */
export function resendSecondsLeft(state: EmailCodeState, now: number): number {
  return Math.max(0, Math.ceil((state.resendAt - now) / 1000));
}

export function emailCodeReducer(state: EmailCodeState, action: EmailCodeAction): EmailCodeState {
  const settles = action.type === "send_result" || action.type === "verify_result";
  if (state.pending && !settles) return state;
  switch (action.type) {
    case "email_changed":
      return { ...state, email: action.email, result: null };
    case "send":
      if (!EMAIL.test(state.email.trim())) return { ...state, result: { kind: "invalid_email" } };
      // Back from "Use a different email" with the same address: its code still works, and
      // Supabase would refuse a new one this soon.
      if (normalize(state.email) === state.sentTo && resendSecondsLeft(state, action.now) > 0) {
        return { ...state, step: "code", result: null };
      }
      return { ...state, pending: "send", result: null };
    case "resend":
      if (resendSecondsLeft(state, action.now) > 0) return state;
      return { ...state, pending: "send", result: null };
    case "send_result": {
      const { result, now } = action;
      if (result.kind === "sent") {
        return {
          ...state,
          step: "code",
          code: "",
          pending: null,
          result: null,
          resendAt: now + RESEND_COOLDOWN_MS,
          sentTo: normalize(state.email),
        };
      }
      const resendAt = result.kind === "rate_limited" ? now + RESEND_COOLDOWN_MS : state.resendAt;
      return { ...state, pending: null, result, resendAt };
    }
    case "code_changed":
      return { ...state, code: action.code.replace(/\D/g, "").slice(0, CODE_LENGTH), result: null };
    case "verify":
      if (state.code.length !== CODE_LENGTH) return state;
      return { ...state, pending: "verify", result: null };
    case "verify_result": {
      const { result } = action;
      // Signed in: stay pending (buttons disabled) while the page navigates away.
      if (result.kind === "ok") return state;
      const resendAt = result.kind === "expired" ? 0 : state.resendAt;
      return { ...state, pending: null, result, resendAt };
    }
    case "use_different_email":
      return { ...state, step: "email", code: "", result: null };
  }
}
