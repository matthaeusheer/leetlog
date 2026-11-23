import { describe, expect, it } from "vitest";
import { phoneViewClasses } from "./phone-view";

describe("phoneViewClasses", () => {
  it("shows the list on phones and the grid from sm up by default", () => {
    expect(phoneViewClasses("list")).toEqual({ list: "sm:hidden", table: "max-sm:hidden" });
  });

  it("shows the grid at every width when Table is chosen", () => {
    expect(phoneViewClasses("table")).toEqual({ list: "hidden", table: "" });
  });
});
