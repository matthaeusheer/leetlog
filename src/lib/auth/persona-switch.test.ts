import { describe, expect, it } from "vitest";
import { canSwitchToPersona } from "./persona-switch";

const base = {
  userEmail: "boss@x.com",
  adminEmails: ["boss@x.com"],
  personaEmail: "peter@leetlog.test",
  personaPassword: "secret",
};

describe("canSwitchToPersona", () => {
  it("allows a listed admin to switch to a persona", () => {
    expect(canSwitchToPersona(base)).toEqual({ ok: true });
  });

  it("matches the admin email case-insensitively", () => {
    expect(canSwitchToPersona({ ...base, userEmail: "BOSS@x.com" })).toEqual({ ok: true });
  });

  it("refuses everyone when there are no admins", () => {
    expect(canSwitchToPersona({ ...base, adminEmails: [] })).toEqual({
      ok: false,
      reason: "not-admin",
    });
  });

  it("refuses a signed-in user who is not an admin", () => {
    expect(canSwitchToPersona({ ...base, userEmail: "other@x.com" })).toEqual({
      ok: false,
      reason: "not-admin",
    });
    expect(canSwitchToPersona({ ...base, userEmail: undefined })).toEqual({
      ok: false,
      reason: "not-admin",
    });
  });

  it("refuses an email that is not a persona", () => {
    expect(canSwitchToPersona({ ...base, personaEmail: "mallory@leetlog.test" })).toEqual({
      ok: false,
      reason: "unknown-persona",
    });
    expect(canSwitchToPersona({ ...base, personaEmail: "victim@x.com" })).toEqual({
      ok: false,
      reason: "unknown-persona",
    });
  });

  it("refuses when PERSONA_PASSWORD is unset or empty", () => {
    for (const personaPassword of [undefined, ""]) {
      expect(canSwitchToPersona({ ...base, personaPassword })).toEqual({
        ok: false,
        reason: "no-password",
      });
    }
  });
});
