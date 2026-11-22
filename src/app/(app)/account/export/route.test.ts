import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string; email: string } | null,
  fail: false,
  selects: [] as string[],
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: (table: string) => {
      const query = {
        select: (columns: string) => {
          state.selects.push(`${table}:${columns}`);
          return query;
        },
        order: () => query,
        range: async () =>
          state.fail
            ? { data: null, error: new Error("db down") }
            : {
                data: table === "topics" ? [{ id: "t1", name: "Arrays" }] : [],
                error: null,
              },
      };
      return query;
    },
  }),
}));

import { GET } from "./route";

const call = (query = "") => GET(new NextRequest(`http://localhost/account/export${query}`));

describe("GET /account/export", () => {
  beforeEach(() => {
    state.user = { id: "u1", email: "me@example.com" };
    state.fail = false;
    state.selects = [];
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("rejects signed-out requests", async () => {
    state.user = null;
    expect((await call()).status).toBe(401);
  });

  it("returns the JSON export as a private attachment", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="leetlog-export-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.json();
    expect(body).toMatchObject({ schemaVersion: 1, email: "me@example.com" });
    expect(body.topics).toEqual([{ id: "t1", name: "Arrays" }]);
    expect(state.selects.every((s) => !/user_id|fts/.test(s))).toBe(true);
  });

  it("returns the Attempts CSV for ?format=csv", async () => {
    const response = await call("?format=csv");
    expect(response.headers.get("content-type")).toMatch(/^text\/csv/);
    expect(response.headers.get("content-disposition")).toMatch(/leetlog-attempts-.*\.csv/);
    expect((await response.text()).startsWith("Name,Date,Topic")).toBe(true);
  });

  it("answers 500 without a partial body when a query fails", async () => {
    state.fail = true;
    const response = await call();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Export is unavailable right now. Try again.",
    });
  });
});
