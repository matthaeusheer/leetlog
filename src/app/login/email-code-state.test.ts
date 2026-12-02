import { describe, expect, it } from "vitest";
import {
  type EmailCodeState,
  emailCodeReducer,
  initialEmailCodeState,
  resendSecondsLeft,
} from "./email-code-state";

const T0 = 1_000_000;

function run(...actions: Parameters<typeof emailCodeReducer>[1][]): EmailCodeState {
  return actions.reduce(emailCodeReducer, initialEmailCodeState);
}

describe("emailCodeReducer: email entry", () => {
  it("a valid email sends, then swaps to the code step for that address", () => {
    const sending = run(
      { type: "email_changed", email: "ada@example.com" },
      { type: "send", now: T0 },
    );
    expect(sending.pending).toBe("send");
    const sent = emailCodeReducer(sending, {
      type: "send_result",
      result: { kind: "sent" },
      now: T0,
    });
    expect(sent.step).toBe("code");
    expect(sent.email).toBe("ada@example.com");
    expect(sent.pending).toBeNull();
  });

  it("an invalid email is refused before anything is sent", () => {
    const state = run({ type: "email_changed", email: "ada@example" }, { type: "send", now: T0 });
    expect(state.pending).toBeNull();
    expect(state.result).toEqual({ kind: "invalid_email" });
  });

  it("trims the email before checking it", () => {
    expect(
      run({ type: "email_changed", email: "  ada@example.com " }, { type: "send", now: T0 })
        .pending,
    ).toBe("send");
  });

  it("stays on email entry when the address isn't invited, rate limited or failing", () => {
    for (const kind of ["not_allowed", "rate_limited", "error", "invalid_email"] as const) {
      const state = emailCodeReducer(
        run({ type: "email_changed", email: "ada@example.com" }, { type: "send", now: T0 }),
        { type: "send_result", result: { kind }, now: T0 },
      );
      expect(state.step).toBe("email");
      expect(state.result).toEqual({ kind });
      expect(state.pending).toBeNull();
    }
  });

  it("editing the email clears the last error", () => {
    const state = run(
      { type: "email_changed", email: "ada@" },
      { type: "send", now: T0 },
      { type: "email_changed", email: "ada@example.com" },
    );
    expect(state.result).toBeNull();
  });
});

/** On the code step for ada@example.com, the code sent at T0. */
function codeStep(...actions: Parameters<typeof emailCodeReducer>[1][]): EmailCodeState {
  return run(
    { type: "email_changed", email: "ada@example.com" },
    { type: "send", now: T0 },
    { type: "send_result", result: { kind: "sent" }, now: T0 },
    ...actions,
  );
}

describe("resend countdown", () => {
  it("counts down 60 seconds from the send, rounding up", () => {
    const state = codeStep();
    expect(resendSecondsLeft(state, T0)).toBe(60);
    expect(resendSecondsLeft(state, T0 + 18_000)).toBe(42);
    expect(resendSecondsLeft(state, T0 + 59_001)).toBe(1);
    expect(resendSecondsLeft(state, T0 + 60_000)).toBe(0);
  });

  it("ignores Resend code during the countdown", () => {
    expect(codeStep({ type: "resend", now: T0 + 30_000 }).pending).toBeNull();
  });

  it("resends after the countdown and starts it again", () => {
    const sending = codeStep(
      { type: "code_changed", code: "123" },
      { type: "resend", now: T0 + 60_000 },
    );
    expect(sending.pending).toBe("send");
    const sent = emailCodeReducer(sending, {
      type: "send_result",
      result: { kind: "sent" },
      now: T0 + 61_000,
    });
    expect(sent.step).toBe("code");
    expect(sent.code).toBe("");
    expect(resendSecondsLeft(sent, T0 + 61_000)).toBe(60);
  });

  it("a rate-limited resend stays on the code step and waits again", () => {
    const state = codeStep(
      { type: "resend", now: T0 + 60_000 },
      {
        type: "send_result",
        result: { kind: "rate_limited" },
        now: T0 + 61_000,
      },
    );
    expect(state.step).toBe("code");
    expect(state.result).toEqual({ kind: "rate_limited" });
    expect(resendSecondsLeft(state, T0 + 61_000)).toBe(60);
  });

  it("a failed resend stays on the code step and can be retried at once", () => {
    const state = codeStep(
      { type: "resend", now: T0 + 60_000 },
      {
        type: "send_result",
        result: { kind: "error" },
        now: T0 + 61_000,
      },
    );
    expect(state.step).toBe("code");
    expect(state.result).toEqual({ kind: "error" });
    expect(resendSecondsLeft(state, T0 + 61_000)).toBe(0);
  });
});

describe("code entry", () => {
  it("keeps only digits, at most 6 (a pasted code may carry spaces)", () => {
    expect(codeStep({ type: "code_changed", code: "123 456" }).code).toBe("123456");
    expect(codeStep({ type: "code_changed", code: "12a3" }).code).toBe("123");
    expect(codeStep({ type: "code_changed", code: "12345678" }).code).toBe("123456");
  });

  it("verifies only a full 6-digit code", () => {
    expect(
      codeStep({ type: "code_changed", code: "12345" }, { type: "verify" }).pending,
    ).toBeNull();
    expect(codeStep({ type: "code_changed", code: "123456" }, { type: "verify" }).pending).toBe(
      "verify",
    );
  });

  it("ignores everything else while a request runs (no second code, no double submit)", () => {
    const verifying = codeStep({ type: "code_changed", code: "123456" }, { type: "verify" });
    expect(emailCodeReducer(verifying, { type: "verify" })).toBe(verifying);
    expect(emailCodeReducer(verifying, { type: "resend", now: T0 + 120_000 })).toBe(verifying);
    expect(emailCodeReducer(verifying, { type: "use_different_email" })).toBe(verifying);
  });

  it("stays pending after a correct code, while the page navigates", () => {
    const state = codeStep(
      { type: "code_changed", code: "123456" },
      { type: "verify" },
      { type: "verify_result", result: { kind: "ok", next: "/" } },
    );
    expect(state.pending).toBe("verify");
    expect(state.result).toBeNull();
  });

  it("a wrong code keeps the field for another try", () => {
    const state = codeStep(
      { type: "code_changed", code: "123456" },
      { type: "verify" },
      { type: "verify_result", result: { kind: "wrong_code" } },
    );
    expect(state.step).toBe("code");
    expect(state.code).toBe("123456");
    expect(state.pending).toBeNull();
    expect(state.result).toEqual({ kind: "wrong_code" });
  });

  it("a rate-limited check keeps the code step and the code, with the countdown unchanged", () => {
    const before = codeStep({ type: "code_changed", code: "123456" });
    const state = codeStep(
      { type: "code_changed", code: "123456" },
      { type: "verify" },
      { type: "verify_result", result: { kind: "rate_limited" } },
    );
    expect(state.step).toBe("code");
    expect(state.code).toBe("123456");
    expect(state.pending).toBeNull();
    expect(state.result).toEqual({ kind: "rate_limited" });
    expect(state.resendAt).toBe(before.resendAt);
  });

  it("an expired code makes Resend code available at once", () => {
    const state = codeStep(
      { type: "code_changed", code: "123456" },
      { type: "verify" },
      { type: "verify_result", result: { kind: "expired" } },
    );
    expect(state.result).toEqual({ kind: "expired" });
    expect(resendSecondsLeft(state, T0 + 1_000)).toBe(0);
  });

  it("Use a different email returns to email entry with the address kept", () => {
    const state = codeStep({ type: "code_changed", code: "12" }, { type: "use_different_email" });
    expect(state.step).toBe("email");
    expect(state.email).toBe("ada@example.com");
    expect(state.code).toBe("");
    expect(state.result).toBeNull();
  });

  it("the same address again during the countdown goes back to its code, sending nothing", () => {
    const back = codeStep({ type: "use_different_email" });
    const again = emailCodeReducer(back, { type: "send", now: T0 + 10_000 });
    expect(again.pending).toBeNull();
    expect(again.step).toBe("code");
    const edited = emailCodeReducer(
      emailCodeReducer(back, { type: "email_changed", email: " Ada@Example.com" }),
      { type: "send", now: T0 + 10_000 },
    );
    expect(edited.step).toBe("code");
  });

  it("another address, or the same one after the countdown, sends a new code", () => {
    const back = codeStep({ type: "use_different_email" });
    const other = emailCodeReducer(
      emailCodeReducer(back, { type: "email_changed", email: "bob@example.com" }),
      { type: "send", now: T0 + 10_000 },
    );
    expect(other.pending).toBe("send");
    expect(emailCodeReducer(back, { type: "send", now: T0 + 60_000 }).pending).toBe("send");
  });
});
