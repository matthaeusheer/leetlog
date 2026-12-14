import { describe, expect, it } from "vitest";
import { PROBLEM_TABLE } from "../problem-table/lookup";
import { factsFromGraphql, pageOf, resolveFacts } from "./problem-page";

describe("the problem page the user is on", () => {
  it("is a LeetCode problem, its solutions or editorial", () => {
    expect(pageOf("https://leetcode.com", "/problems/two-sum/")).toEqual({
      site: "leetcode",
      slug: "two-sum",
      solutions: false,
    });
    expect(pageOf("https://leetcode.com", "/problems/two-sum/description/")?.solutions).toBe(false);
    expect(
      pageOf("https://leetcode.com", "/problems/two-sum/submissions/1234567/")?.solutions,
    ).toBe(false);
    expect(pageOf("https://leetcode.com", "/problems/two-sum/solutions/")?.solutions).toBe(true);
    expect(
      pageOf("https://leetcode.com", "/problems/two-sum/solutions/1234/hash-map/")?.solutions,
    ).toBe(true);
    expect(pageOf("https://leetcode.com", "/problems/two-sum/editorial/")?.solutions).toBe(true);
  });

  it("is a NeetCode problem or its solution", () => {
    expect(pageOf("https://neetcode.io", "/problems/two-integer-sum/question")).toEqual({
      site: "neetcode",
      slug: "two-integer-sum",
      solutions: false,
    });
    expect(pageOf("https://neetcode.io", "/problems/two-integer-sum/solution")?.solutions).toBe(
      true,
    );
    expect(pageOf("https://neetcode.io", "/problems/two-integer-sum")?.solutions).toBe(false);
  });

  it("is none elsewhere", () => {
    expect(pageOf("https://leetcode.com", "/problemset/")).toBeNull();
    expect(pageOf("https://neetcode.io", "/practice")).toBeNull();
    expect(pageOf("https://example.com", "/problems/two-sum/")).toBeNull();
  });
});

describe("a problem's facts", () => {
  const noGraphql = async () => {
    throw new Error("not asked");
  };

  it("come from the problem table by LeetCode slug", async () => {
    const facts = await resolveFacts(
      { site: "leetcode", slug: "two-sum", solutions: false },
      { title: "Two Sum - LeetCode", graphql: noGraphql },
    );
    expect(facts).toEqual(PROBLEM_TABLE.byLeetcodeSlug("two-sum"));
    expect(facts).toMatchObject({ name: "Two Sum", number: 1, difficulty: "Easy" });
  });

  it("land NeetCode's renamed problems on the LeetCode problem", async () => {
    const facts = await resolveFacts(
      { site: "neetcode", slug: "two-integer-sum", solutions: false },
      { title: "NeetCode", graphql: noGraphql },
    );
    expect(facts).toMatchObject({
      site: "neetcode",
      name: "Two Sum",
      number: 1,
      difficulty: "Easy",
      topic: "Arrays & Hashing",
      url: "https://leetcode.com/problems/two-sum/",
    });
  });

  it("are asked from LeetCode for a LeetCode problem outside the table", async () => {
    const asked: unknown[] = [];
    const facts = await resolveFacts(
      { site: "leetcode", slug: "add-strings", solutions: false },
      {
        title: "Add Strings - LeetCode",
        graphql: async (body) => {
          asked.push(body);
          return {
            data: {
              question: { questionFrontendId: "415", title: "Add Strings", difficulty: "Easy" },
            },
          };
        },
      },
    );
    expect(asked).toEqual([
      {
        query: "query q($s:String!){question(titleSlug:$s){questionFrontendId title difficulty}}",
        variables: { s: "add-strings" },
      },
    ]);
    expect(facts).toEqual({
      site: "leetcode",
      slug: "add-strings",
      name: "Add Strings",
      number: 415,
      difficulty: "Easy",
      topic: null,
      url: "https://leetcode.com/problems/add-strings/",
    });
  });

  it("fall back to the page's title when LeetCode does not answer", async () => {
    const failing = async () => {
      throw new Error("offline");
    };
    expect(
      await resolveFacts(
        { site: "leetcode", slug: "add-strings", solutions: false },
        { title: "Add Strings - LeetCode", graphql: failing },
      ),
    ).toEqual({
      site: "leetcode",
      slug: "add-strings",
      name: "Add Strings",
      number: null,
      difficulty: null,
      topic: null,
      url: "https://leetcode.com/problems/add-strings/",
    });
  });

  it("are a NeetCode-only problem from the slug when no one knows it", async () => {
    expect(
      await resolveFacts(
        { site: "neetcode", slug: "python-decorators", solutions: false },
        { title: "NeetCode", graphql: noGraphql },
      ),
    ).toEqual({
      site: "neetcode",
      slug: "python-decorators",
      name: "Python Decorators",
      number: null,
      difficulty: null,
      topic: null,
      url: "https://neetcode.io/problems/python-decorators/question",
    });
  });
});

describe("LeetCode's question answer", () => {
  it("is read field by field", () => {
    expect(
      factsFromGraphql("lru-cache", {
        data: { question: { questionFrontendId: "146", title: "LRU Cache", difficulty: "Medium" } },
      }),
    ).toMatchObject({ name: "LRU Cache", number: 146, difficulty: "Medium" });
    expect(
      factsFromGraphql("x", {
        data: { question: { questionFrontendId: "LCP 01", title: "Guess", difficulty: "Brutal" } },
      }),
    ).toMatchObject({ name: "Guess", number: null, difficulty: null });
  });

  it("is nothing when malformed", () => {
    expect(factsFromGraphql("x", null)).toBeNull();
    expect(factsFromGraphql("x", { data: { question: null } })).toBeNull();
    expect(factsFromGraphql("x", { errors: [{ message: "no" }] })).toBeNull();
    expect(factsFromGraphql("x", { data: { question: { title: "  " } } })).toBeNull();
  });
});
