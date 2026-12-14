import { describe, expect, it } from "vitest";
import { EXTENSION_LOOP_MS, extensionPhaseAt } from "./extension-demo";

describe("the Extension section's loop", () => {
  it("starts on the finished state (what is shown before it plays), then replays", () => {
    expect(extensionPhaseAt(0)).toBe("panel");
    expect(extensionPhaseAt(4999)).toBe("panel");
    expect(extensionPhaseAt(5000)).toBe("idle");
    expect(extensionPhaseAt(6400)).toBe("accepted");
    expect(extensionPhaseAt(7400)).toBe("panel");
  });

  it("loops", () => {
    expect(EXTENSION_LOOP_MS).toBe(7400);
    expect(extensionPhaseAt(EXTENSION_LOOP_MS + 5000)).toBe("idle");
  });
});
