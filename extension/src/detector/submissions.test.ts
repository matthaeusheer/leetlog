import { describe, expect, it } from "vitest";
import { createDetector } from "./submissions";

// Recorded answers (the sites' web apps).
const leetcodeSubmitBody = JSON.stringify({
  lang: "python3",
  question_id: "1",
  typed_code: "class Solution:\n    def twoSum(self, nums, target):\n        return []\n",
});
const leetcodeSubmit = { submission_id: 1234567 };
const leetcodePending = { state: "PENDING" };
const leetcodeStarted = { state: "STARTED" };
const leetcodeAccepted = {
  status_code: 10,
  lang: "python3",
  run_success: true,
  status_runtime: "4 ms",
  memory: 17_825_792,
  runtime_percentile: 97.4,
  memory_percentile: 45.12,
  question_id: "1",
  code_output: "",
  last_testcase: "",
  expected_output: "",
  task_finish_time: 1764936000123,
  total_correct: 63,
  total_testcases: 63,
  task_name: "judger.judgetask.Judge",
  finished: true,
  submission_id: "1234567",
  status_msg: "Accepted",
  state: "SUCCESS",
};
const leetcodeWrong = {
  status_code: 11,
  lang: "python3",
  run_success: true,
  status_runtime: "N/A",
  memory: 17_412_000,
  question_id: "1",
  total_correct: 12,
  total_testcases: 63,
  runtime_percentile: null,
  memory_percentile: null,
  code_output: "[]",
  std_output: "",
  last_testcase: "[3,2,4]\n6",
  expected_output: "[1,2]",
  task_finish_time: 1764936000123,
  task_name: "judger.judgetask.Judge",
  finished: true,
  submission_id: "1234567",
  status_msg: "Wrong Answer",
  state: "SUCCESS",
};
const leetcodeCompileError = {
  status_code: 20,
  lang: "python3",
  run_success: false,
  compile_error: "Line 3: IndentationError",
  full_compile_error: "Line 3: IndentationError: unexpected indent\n    return []",
  status_runtime: "N/A",
  memory: 0,
  total_correct: null,
  total_testcases: null,
  task_finish_time: 1764936000123,
  task_name: "judger.judgetask.Judge",
  finished: true,
  submission_id: "1234567",
  status_msg: "Compile Error",
  state: "SUCCESS",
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

const NOW = Date.parse("2026-12-05T10:00:00.000Z");

function leetcode(pathname = "/problems/two-sum/description/") {
  const detector = createDetector("leetcode", { now: () => NOW });
  const see = (path: string, response: unknown, requestBody: unknown = null) =>
    detector.observe({ url: `${LC}${path}`, requestBody, response, pathname });
  return { detector, see };
}

const CODE = "class Solution:\n    def twoSum(self, nums, target):\n        return []\n";

describe("a judged LeetCode submission", () => {
  it("is reported once its check answer is Accepted, with the submitted problem, code and results", () => {
    const { see } = leetcode("/problems/somewhere-else/");
    expect(see("/problems/two-sum/submit/", leetcodeSubmit, leetcodeSubmitBody)).toBeNull();
    expect(see("/submissions/detail/1234567/check/", leetcodePending)).toBeNull();
    expect(see("/submissions/detail/1234567/check/", leetcodeStarted)).toBeNull();
    expect(see("/submissions/detail/1234567/check/", leetcodeAccepted)).toEqual({
      site: "leetcode",
      slug: "two-sum",
      submission: {
        submitted_at: "2025-12-05T12:00:00.123Z",
        site: "leetcode",
        external_id: "1234567",
        status: "accepted",
        language: "python3",
        code: CODE,
        runtime_ms: 4,
        memory_kb: 17_408,
        runtime_percentile: 97.4,
        memory_percentile: 45.12,
        passed_tests: 63,
        total_tests: 63,
        failed_input: null,
        actual_output: null,
        expected_output: null,
        error_message: null,
      },
    });
  });

  it("is reported when it failed, with the failing test", () => {
    const { see } = leetcode();
    see("/problems/two-sum/submit/", leetcodeSubmit, leetcodeSubmitBody);
    expect(see("/submissions/detail/1234567/check/", leetcodeWrong)).toEqual({
      site: "leetcode",
      slug: "two-sum",
      submission: {
        submitted_at: "2025-12-05T12:00:00.123Z",
        site: "leetcode",
        external_id: "1234567",
        status: "wrong_answer",
        language: "python3",
        code: CODE,
        runtime_ms: null,
        memory_kb: 17_004,
        runtime_percentile: null,
        memory_percentile: null,
        passed_tests: 12,
        total_tests: 63,
        failed_input: "[3,2,4]\n6",
        actual_output: "[]",
        expected_output: "[1,2]",
        error_message: null,
      },
    });
  });

  it("is reported with its error when it did not compile", () => {
    const { see } = leetcode();
    see("/problems/two-sum/submit/", leetcodeSubmit, leetcodeSubmitBody);
    expect(
      see("/submissions/detail/1234567/check/", leetcodeCompileError)?.submission,
    ).toMatchObject({
      status: "compile_error",
      error_message: "Line 3: IndentationError: unexpected indent\n    return []",
      passed_tests: null,
      total_tests: null,
      runtime_ms: null,
      memory_kb: null,
    });
  });

  it.each([
    ["Time Limit Exceeded", "time_limit_exceeded"],
    ["Memory Limit Exceeded", "memory_limit_exceeded"],
    ["Output Limit Exceeded", "output_limit_exceeded"],
    ["Runtime Error", "runtime_error"],
    ["Internal Error", "other"],
  ])("reads the verdict %s", (statusMsg, status) => {
    const { see } = leetcode();
    expect(
      see("/submissions/detail/1234567/check/", { ...leetcodeWrong, status_msg: statusMsg })
        ?.submission.status,
    ).toBe(status);
  });

  it("is reported once per submission", () => {
    const { see } = leetcode();
    see("/problems/two-sum/submit/", leetcodeSubmit);
    expect(see("/submissions/detail/1234567/check/", leetcodeAccepted)).not.toBeNull();
    expect(see("/submissions/detail/1234567/check/", leetcodeAccepted)).toBeNull();
  });

  it("takes the slug from the page and the language from the answer when the submit call was not seen", () => {
    const { see } = leetcode("/problems/valid-anagram/description/");
    expect(see("/submissions/detail/1234567/check/", leetcodeAccepted)).toMatchObject({
      site: "leetcode",
      slug: "valid-anagram",
      submission: { language: "python3", code: null },
    });
    expect(
      leetcode("/problemset/").see("/submissions/detail/1234567/check/", leetcodeAccepted),
    ).toBeNull();
  });

  it("is timed now when the answer has no finish time", () => {
    const { see } = leetcode();
    const { task_finish_time: _, ...untimed } = leetcodeAccepted;
    expect(see("/submissions/detail/1234567/check/", untimed)?.submission.submitted_at).toBe(
      "2026-12-05T10:00:00.000Z",
    );
  });

  it("leaves out values that are not what they should be", () => {
    const { see } = leetcode();
    expect(
      see("/submissions/detail/1234567/check/", {
        ...leetcodeAccepted,
        memory: "a lot",
        runtime_percentile: 140,
        total_correct: 70,
        status_runtime: "fast",
      })?.submission,
    ).toMatchObject({
      memory_kb: null,
      runtime_percentile: null,
      passed_tests: null,
      total_tests: 63,
      runtime_ms: null,
    });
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

describe("a judged NeetCode submission", () => {
  const detector = () => createDetector("neetcode", { now: () => NOW });
  const submit = `${NC}/api/executeCodeFunctionHttp`;

  it("is reported with the request's problem, code and language", () => {
    expect(
      detector().observe({
        url: submit,
        requestBody: neetcodeRequest("two-integer-sum"),
        response: neetcodeAccepted,
        pathname: "/problems/other/question",
      }),
    ).toEqual({
      site: "neetcode",
      slug: "two-integer-sum",
      submission: {
        submitted_at: "2026-12-05T10:00:00.000Z",
        site: "neetcode",
        external_id: null,
        status: "accepted",
        language: "python",
        code: "class Solution: ...",
        runtime_ms: 50,
        memory_kb: null,
        runtime_percentile: null,
        memory_percentile: null,
        passed_tests: 15,
        total_tests: 15,
        failed_input: null,
        actual_output: null,
        expected_output: null,
        error_message: null,
      },
    });
  });

  it("takes the slug from the page when the request has none", () => {
    expect(
      detector().observe({
        url: submit,
        requestBody: null,
        response: neetcodeAccepted,
        pathname: "/problems/two-integer-sum/solution",
      }),
    ).toMatchObject({
      site: "neetcode",
      slug: "two-integer-sum",
      submission: { code: null, language: null },
    });
    expect(
      detector().observe({
        url: submit,
        requestBody: "{not json",
        response: neetcodeAccepted,
        pathname: "/practice",
      }),
    ).toBeNull();
  });

  it("is reported when it failed, never for Run code", () => {
    const body = neetcodeRequest("two-integer-sum");
    const pathname = "/problems/two-integer-sum/question";
    expect(
      detector().observe({ url: submit, requestBody: body, response: neetcodeWrong, pathname })
        ?.submission,
    ).toMatchObject({ status: "wrong_answer", passed_tests: 3, total_tests: 15 });
    expect(
      detector().observe({
        url: `${NC}/api/runCodeFunctionHttp`,
        requestBody: body,
        response: neetcodeAccepted,
        pathname,
      }),
    ).toBeNull();
  });

  it("keeps a compile or runtime error", () => {
    const body = neetcodeRequest("two-integer-sum");
    const pathname = "/problems/two-integer-sum/question";
    const see = (data: unknown) =>
      detector().observe({ url: submit, requestBody: body, response: { data }, pathname })
        ?.submission;
    expect(
      see({ status: { description: "Compilation Error", id: 6 }, compile_output: "SyntaxError" }),
    ).toMatchObject({ status: "compile_error", error_message: "SyntaxError" });
    expect(
      see({ status: { description: "Runtime Error (NZEC)", id: 11 }, stderr: "IndexError" }),
    ).toMatchObject({ status: "runtime_error", error_message: "IndexError" });
    expect(see({ status: { description: "Time Limit Exceeded", id: 5 } })).toMatchObject({
      status: "time_limit_exceeded",
    });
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
