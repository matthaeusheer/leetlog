import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

const classesOf = (props: Record<string, unknown>) =>
  /class="([^"]*)"/
    .exec(renderToStaticMarkup(createElement(Button, props as never, "x")))?.[1]
    .replaceAll("&amp;", "&")
    .split(" ") ?? [];

describe("Button size icon-tap", () => {
  const classes = classesOf({ variant: "ghost", size: "icon-tap" });

  it("is a 44px square", () => {
    expect(classes).toContain("size-tap");
    expect(classes).not.toContain("h-8");
    expect(classes).not.toContain("px-3");
  });

  it("draws its focus ring inside, so a sheet's edge never clips it", () => {
    expect(classes).toContain("focus-visible:-outline-offset-2");
  });

  it("shows a 20px icon", () => {
    expect(classes).toContain("[&_svg]:size-5");
    expect(classes).not.toContain("[&_svg]:size-4");
  });
});

describe("Button sizes", () => {
  it.each([
    ["sm", ["h-6", "px-2", "text-12"]],
    ["md", ["h-8", "px-3", "text-14"]],
    ["icon", ["size-8"]],
    ["icon-sm", ["size-6"]],
  ])("keeps %s", (size, expected) => {
    expect(classesOf({ size })).toEqual(expect.arrayContaining(expected));
    expect(classesOf({ size })).toContain("[&_svg]:size-4");
  });
});
