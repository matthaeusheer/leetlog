import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { todayIso } from "@/lib/dates";
import type { RecentAttempt } from "./queries";
import { Recent } from "./recent";

const attempt = (id: string, date: string): RecentAttempt => ({
  id,
  problemId: `p-${id}`,
  name: `Problem ${id}`,
  number: 1,
  difficulty: "Easy",
  date,
  solved: null,
  minutes: null,
});

describe("Recent dates", () => {
  it("uses the app-wide compact rule: no year this year, year otherwise", () => {
    const year = todayIso().slice(0, 4);
    const html = renderToStaticMarkup(
      createElement(Recent, {
        recent: [attempt("a", `${year}-03-07`), attempt("b", "2020-11-22")],
      }),
    );
    expect(html).toContain(">07.03.<");
    expect(html).toContain(">22.11.2020<");
  });
});
