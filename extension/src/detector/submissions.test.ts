import { describe, expect, it } from "vitest";
import { createDetector } from "./submissions";

// Recorded answers (the sites' web apps).
const leetcodeSubmit = { submission_id: 1234567 };
const leetcodePending = { state: "PENDING" };
const leetcodeStarted = { state: "STARTED" };
const leetcodeAccepted = {
  status_code: 10,
  lang: "python3",
  run_success: true,
  status_runtime: "0 ms",
  question_id: "1",
  total_correct: 63,
  total_testcases: 63,
  task_name: "judger.judgetask.Judge",
  finished: true,
  submission_id: "1234567",
  status_msg: "Accepted",
  state: "SUCCESS",
};
const leetcodeWrong = {
  ...leetcodeAccepted,
  status_code: 11,
  status_msg: "Wrong Answer",
  total_correct: 12,
};
const leetcodeRun = { interpret_id: "runcode_1733350000.123_AbC", test_case: "[2,7,11,15]\n9" };
const leetcodeRunAccepted = {
  status_code: 10,
  lang: "python3",
  run_success: true,
  status_runtime: "0 ms",
  code_answer: ["[0,1]"],
  expected_code_answer: ["[0,1]"],
  task_name: "judger.runcodetask.RunCode",
  finished: true,
  status_msg: "Accepted",
  state: "SUCCESS",
};

const neetcodeRequest = (problemId: string) =>
  JSON.stringify({ data: { problemId, rawCode: "class Solution: ...", lang: "python" } });
const neetcodeAccepted = {
  data: {
    status: { description: "Accepted", id: 3 },
    stdout: "",
    time: "0.05",
    test_case_count: 15,
    correct_test_case_count: 15,
  },
};
const neetcodeWrong = {
  data: {
    status: { description: "Wrong Answer", id: 4 },
    stdout: "",
    time: "0.05",
    test_case_count: 15,
    correct_test_case_count: 3,
  },
};

const LC = "https://leetcode.com";
const NC = "https://neetcode.io";

function leetcode(pathname = "/problems/two-sum/description/") {
  const detector = createDetector("leetcode");
  const see = (path: string, response: unknown, requestBody: unknown = null) =>
    detector.observe({ url: `${LC}${path}`, requestBody, response, pathname });
  return { detector, see };
}

describe("an Accepted LeetCode submission", () => {
  it("is reported once its check answer is Accepted, with the submitted problem's slug", () => {
    const { see } = leetcode("/problems/somewhere-else/");
    expect(see("/problems/two-sum/submit/", leetcodeSubmit)).toBeNull();
    expect(see("/submissions/detail/1234567/check/", leetcodePending)).toBeNull();
    expect(see("/submissions/detail/1234567/check/", leetcodeStarted)).toBeNull();
    expect(see("/submissions/detail/1234567/check/", leetcodeAccepted)).toEqual({
      site: "leetcode",
      slug: "two-sum",
    });
  });

  it("is reported once per submission", () => {
    const { see } = leetcode();
    see("/problems/two-sum/submit/", leetcodeSubmit);
    expect(see("/submissions/detail/1234567/check/", leetcodeAccepted)).not.toBeNull();
    expect(see("/submissions/detail/1234567/check/", leetcodeAccepted)).toBeNull();
  });

  it("takes the slug from the page when the submit call was not seen", () => {
    const { see } = leetcode("/problems/valid-anagram/description/");
    expect(see("/submissions/detail/1234567/check/", leetcodeAccepted)).toEqual({
      site: "leetcode",
      slug: "valid-anagram",
    });
    expect(
      leetcode("/problemset/").see("/submissions/detail/1234567/check/", leetcodeAccepted),
    ).toBeNull();
  });

  it("is not a wrong answer", () => {
    const { see } = leetcode();
    see("/problems/two-sum/submit/", leetcodeSubmit);
    expect(see("/submissions/detail/1234567/check/", leetcodeWrong)).toBeNull();
  });

  it("is never Run code, even when its sample tests pass", () => {
    const { see } = leetcode();
    expect(see("/problems/two-sum/interpret_solution/", leetcodeRun)).toBeNull();
    expect(
      see("/submissions/detail/runcode_1733350000.123_AbC/check/", leetcodeRunAccepted),
    ).toBeNull();
    // Even a judge-looking answer on a run id.
    expect(
      see("/submissions/detail/runcode_1733350000.123_AbC/check/", leetcodeAccepted),
    ).toBeNull();
  });

  it("ignores malformed answers and other calls", () => {
    const { see } = leetcode();
    for (const response of [null, "Accepted", [], 42, { status_msg: "Accepted" }]) {
      expect(see("/submissions/detail/1234567/check/", response)).toBeNull();
      expect(see("/problems/two-sum/submit/", response)).toBeNull();
    }
    expect(see("/graphql/", leetcodeAccepted)).toBeNull();
    expect(
      see("/submissions/detail/1234567/check/", { ...leetcodeAccepted, state: "PENDING" }),
    ).toBeNull();
  });

  it("is only from leetcode.com", () => {
    const { detector } = leetcode();
    expect(
      detector.observe({
        url: "https://example.com/submissions/detail/1234567/check/",
        requestBody: null,
        response: leetcodeAccepted,
        pathname: "/problems/two-sum/",
      }),
    ).toBeNull();
  });
});

describe("which calls the detector reads", () => {
  it("is only the submit and check calls", () => {
    const lc = createDetector("leetcode");
    expect(lc.wants(`${LC}/problems/two-sum/submit/`)).toBe(true);
    expect(lc.wants(`${LC}/submissions/detail/1234567/check/`)).toBe(true);
    expect(lc.wants(`${LC}/problems/two-sum/interpret_solution/`)).toBe(false);
    expect(lc.wants(`${LC}/graphql/`)).toBe(false);
    expect(lc.wants("not a url")).toBe(false);
    const nc = createDetector("neetcode");
    expect(nc.wants(`${NC}/api/executeCodeFunctionHttp`)).toBe(true);
    expect(nc.wants(`${NC}/api/runCodeFunctionHttp`)).toBe(false);
  });
});

describe("an Accepted NeetCode submission", () => {
  const detector = () => createDetector("neetcode");
  const submit = `${NC}/api/executeCodeFunctionHttp`;

  it("is reported with the request's problem", () => {
    expect(
      detector().observe({
        url: submit,
        requestBody: neetcodeRequest("two-integer-sum"),
        response: neetcodeAccepted,
        pathname: "/problems/other/question",
      }),
    ).toEqual({ site: "neetcode", slug: "two-integer-sum" });
  });

  it("takes the slug from the page when the request has none", () => {
    expect(
      detector().observe({
        url: submit,
        requestBody: null,
        response: neetcodeAccepted,
        pathname: "/problems/two-integer-sum/solution",
      }),
    ).toEqual({ site: "neetcode", slug: "two-integer-sum" });
    expect(
      detector().observe({
        url: submit,
        requestBody: "{not json",
        response: neetcodeAccepted,
        pathname: "/practice",
      }),
    ).toBeNull();
  });

  it("is not a wrong answer, nor Run code", () => {
    const body = neetcodeRequest("two-integer-sum");
    const pathname = "/problems/two-integer-sum/question";
    expect(
      detector().observe({ url: submit, requestBody: body, response: neetcodeWrong, pathname }),
    ).toBeNull();
    expect(
      detector().observe({
        url: `${NC}/api/runCodeFunctionHttp`,
        requestBody: body,
        response: neetcodeAccepted,
        pathname,
      }),
    ).toBeNull();
  });

  it("ignores malformed answers", () => {
    for (const response of [null, {}, { data: null }, { data: { status: "Accepted" } }]) {
      expect(
        detector().observe({
          url: submit,
          requestBody: neetcodeRequest("two-integer-sum"),
          response,
          pathname: "/problems/two-integer-sum/question",
        }),
      ).toBeNull();
    }
  });
});
