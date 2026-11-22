import { describe, expect, it } from "vitest";
import { checkAvatarBytes, generatedAvatar, sniffImageType } from "./avatar-image";
import { goalCaption, LEETCODE_TOTALS, parseGoal } from "./goal";
import { applyGoalTotals, NEETCODE_TOTALS } from "./goal-totals";
import { checkUsername, defaultUsername, usernameChanged } from "./username";

describe("checkUsername", () => {
  it("trims and keeps the case", () => {
    expect(checkUsername("  Alice_1 ")).toEqual({ ok: true, value: "Alice_1" });
  });
  it.each(["a", "", "-x", "_x", "has space", "dot.name", "ä-ö"])("rejects %j", (name) => {
    expect(checkUsername(name).ok).toBe(false);
  });
  it("rejects over 30 characters", () => {
    expect(checkUsername("a".repeat(31)).ok).toBe(false);
    expect(checkUsername("a".repeat(30)).ok).toBe(true);
  });
});

describe("usernameChanged", () => {
  it("counts a case-only rename as a change, so it can be saved", () => {
    expect(usernameChanged("Peter", "peter")).toBe(true);
    expect(checkUsername("Peter")).toEqual({ ok: true, value: "Peter" });
  });
  it("is false for the same name, ignoring surrounding spaces", () => {
    expect(usernameChanged(" peter ", "peter")).toBe(false);
  });
  it("is true for any other name", () => {
    expect(usernameChanged("pete", "peter")).toBe(true);
  });
});

describe("defaultUsername", () => {
  it("uses the email local part", () => {
    expect(defaultUsername("Matt.Heer@example.com")).toBe("matt-heer");
  });
  it("falls back when too short", () => {
    expect(defaultUsername("+@example.com")).toBe("user");
  });
  it("always passes the username check", () => {
    for (const email of ["a@b.c", "x.y+tag@z.io", "___@z.io", `${"q".repeat(60)}@z.io`]) {
      expect(checkUsername(defaultUsername(email)).ok).toBe(true);
    }
  });
});

describe("avatar bytes", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
  it("recognises the allowed types", () => {
    expect(sniffImageType(jpeg)).toBe("image/jpeg");
    expect(sniffImageType(png)).toBe("image/png");
    expect(sniffImageType(webp)).toBe("image/webp");
  });
  it("refuses SVG and anything else", () => {
    const svg = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    expect(checkAvatarBytes(svg).ok).toBe(false);
    expect(checkAvatarBytes(new Uint8Array()).ok).toBe(false);
  });
  it("refuses an oversized image", () => {
    const big = new Uint8Array(100_001);
    big.set(jpeg);
    expect(checkAvatarBytes(big).ok).toBe(false);
  });
});

describe("generatedAvatar", () => {
  it("is stable for a username and uses its initial", () => {
    expect(generatedAvatar("id-1", "zoe")).toEqual(generatedAvatar("id-1", "zoe"));
    expect(generatedAvatar("id-1", "zoe").initial).toBe("Z");
  });
});

describe("parseGoal", () => {
  it("accepts only known goals", () => {
    expect(parseGoal("leetcode")).toBe("leetcode");
    expect(parseGoal("top125")).toBeNull();
  });
});

describe("applyGoalTotals", () => {
  const rows = [
    { difficulty: "Easy" as const, clean: 3, assisted: 1, total: 5 },
    { difficulty: "Hard" as const, clean: 0, assisted: 0, total: 2 },
  ];
  it("leaves the database totals for the logged goal", () => {
    expect(applyGoalTotals(rows, "logged")).toBe(rows);
  });
  it("measures against the 150 NeetCode problems, whatever the user has logged", () => {
    const result = applyGoalTotals(rows, "neetcode150");
    expect(result.map((row) => row.total)).toEqual([
      NEETCODE_TOTALS.Easy,
      NEETCODE_TOTALS.Medium,
      NEETCODE_TOTALS.Hard,
    ]);
    expect(NEETCODE_TOTALS.Easy + NEETCODE_TOTALS.Medium + NEETCODE_TOTALS.Hard).toBe(150);
    expect(result[0]).toMatchObject({ clean: 3, assisted: 1 });
  });
  it("measures against all of LeetCode, keeping solved counts and filling gaps", () => {
    const result = applyGoalTotals(rows, "leetcode");
    expect(result.map((row) => row.difficulty)).toEqual(["Easy", "Medium", "Hard"]);
    expect(result[0]).toMatchObject({ clean: 3, assisted: 1, total: LEETCODE_TOTALS.Easy });
    expect(result[1]).toMatchObject({ clean: 0, assisted: 0, total: LEETCODE_TOTALS.Medium });
  });
});

describe("goalCaption", () => {
  it("names the goal", () => {
    expect(goalCaption("neetcode150")).toBe("of NeetCode 150");
    expect(goalCaption("logged")).toBe("of your logged problems");
    expect(goalCaption("leetcode")).toBe("of all LeetCode problems");
  });
});
