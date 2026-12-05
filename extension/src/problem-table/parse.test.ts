import { describe, expect, it } from "vitest";
import { parseNeetcodeBundle } from "./parse";

// Excerpts of NeetCode's main.<hash>.js, as served.
const bundle = [
  'x=[{problem:"Two Sum",pattern:"Arrays & Hashing",link:"two-sum/",video:"KLlXCFG5TnA",difficulty:"Easy",code:"0001-two-sum",neetcode150:!0,blind75:!0,ncLink:"two-integer-sum/"},',
  '{problem:"Kth Largest Element In a Stream",pattern:"Heap / Priority Queue",link:"kth-largest-element-in-a-stream/",difficulty:"Easy",code:"0703-kth-largest-element-in-a-stream",ncLink:"kth-largest-integer-in-a-stream/"},',
  '{problem:"Lemonade Change",pattern:"Greedy",link:"lemonade-change/",difficulty:"Easy",code:"860-lemonade-change",ncLink:"lemonade-change/"},',
  '{problem:"Flip Game",pattern:"Arrays & Hashing",link:"flip-game/",difficulty:"Easy",ncLink:"flip-game/"},',
  '{problem:"Say \\"Hi\\"",pattern:"1-D Dynamic Programming",link:"say-hi/",difficulty:"Hard",code:"9999-say-hi",ncLink:"say-hi/"},',
  '{problem:"Counter",pattern:"JavaScript",link:"counter/",difficulty:"Easy",code:"2620-counter"}]',
].join("");

describe("parseNeetcodeBundle", () => {
  const table = parseNeetcodeBundle(bundle);

  it("reads each NeetCode problem with its LeetCode slug, number and LeetLog Topic", () => {
    expect(table.topics).toEqual(["Arrays & Hashing", "Heap / Prio Queue", "Greedy", "1-D DP"]);
    expect(table.rows).toEqual([
      ["two-integer-sum", "two-sum", 1, "Two Sum", "E", 0],
      [
        "kth-largest-integer-in-a-stream",
        "kth-largest-element-in-a-stream",
        703,
        "Kth Largest Element In a Stream",
        "E",
        1,
      ],
      ["lemonade-change", "", 860, "Lemonade Change", "E", 2],
      ["flip-game", "", null, "Flip Game", "E", 0],
      ["say-hi", "", 9999, 'Say "Hi"', "H", 3],
    ]);
  });

  it("finds nothing in a bundle without problems", () => {
    expect(parseNeetcodeBundle("var a=1;").rows).toEqual([]);
  });
});
