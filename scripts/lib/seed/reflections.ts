/**
 * Reflection text for generated Attempts. Written to read like notes a
 * data-minded product manager leaves after a sitting: short, honest, and about
 * the idea rather than the code. Generic per outcome, plus a few per topic.
 * Each string is used at most once per profile.
 */
import type { LoggedSolveStatus } from "../../../src/lib/enums";

export const REFLECTIONS: Record<LoggedSolveStatus | "repeat", string[]> = {
  Yes: [
    "Clean on the first pass. Wrote the brute force in my head, saw the cost, fixed it.",
    "Knew the pattern as soon as I read the constraints.",
    "Straightforward once I drew the example on paper first.",
    "Edge cases (empty input, single element) caught before running.",
    "Finished with time to spare. Complexity: O(n) time, O(n) space.",
    "Same idea as one I did last week, so this one went quickly.",
    "Naming the variables well made the loop obvious.",
    "No hints needed. Still slower than I'd like in an interview.",
    "Easy to over-think. The simple version was right.",
    "Tested two small cases by hand before submitting. Passed first try.",
  ],
  "With hints": [
    "Stuck for ten minutes, then a hint about the data structure unlocked it.",
    "Had the right idea but the off-by-one in the loop bounds cost me twenty minutes.",
    "Needed the hint to see what to keep in the map.",
    "Brute force was easy; getting from O(n^2) to O(n) needed a nudge.",
    "I kept solving the wrong subproblem. Re-reading the question helped.",
    "Peeked at the first line of the hint, then it clicked.",
    "Got it after sketching the first three steps on paper.",
    "Messy first version. Cleaned it up after it passed.",
    "Close to a good solution but missed a duplicate-handling case.",
    "Should have asked the clarifying question about sorted input earlier.",
  ],
  "With solutions": [
    "Read the editorial. The key insight was not obvious from the statement.",
    "Could not get past the brute force. Solution used a technique I hadn't practised yet.",
    "Understood the solution only after re-implementing it from memory.",
    "Watched a walkthrough, then wrote it myself the next day.",
    "Too many moving parts for me right now. Writing the invariant down helped.",
    "The trick is simple once you know it. Adding to my notes.",
    "Solution was shorter than my attempt by half. Need to trust the recurrence.",
    "I wouldn't have found this in an interview. Redo in a few weeks.",
  ],
  No: [
    "Ran out of time. Didn't see the approach at all.",
    "Wrong approach for 30 minutes. Should have tried small examples sooner.",
    "Got lost in the edge cases. Need a cleaner way to think about this.",
    "Gave up on this one. Will read the solution and come back.",
    "Time limit exceeded on large inputs: my solution was quadratic.",
    "Needs a technique I haven't learned yet.",
    "Not enough time to finish; got the first half right.",
    "Confused the problem with a similar one and went down the wrong path.",
  ],
  repeat: [
    "Second time, much smoother. Remembered the key insight.",
    "Solved it without peeking at my notes this time.",
    "Faster than last time, but I forgot the base case first.",
    "Better, still shaky on the edge cases.",
    "Cleaner solution than my first one. Variable names finally make sense.",
    "Recognised it as the same pattern straight away.",
    "I remembered the idea but not the details; reconstructing it was good practice.",
    "Wrote it from scratch. Fewer bugs than last time.",
  ],
};

export const TOPIC_NOTES: Record<string, string[]> = {
  "Arrays & Hashing": [
    "A dict beats re-scanning: trade memory for a lookup.",
    "Key idea: a canonical key per group.",
    "Counting first and deciding second keeps the logic simple.",
  ],
  "Two Pointers": [
    "Sort first, then move the pointer that can only improve the answer.",
    "Skip duplicates after using a value, not before.",
    "Two pointers needs a proof of which side to move; I guessed at first.",
  ],
  "Sliding Window": [
    "Grow right, shrink left while the window is invalid.",
    "Update the answer after shrinking for 'longest', while valid for 'shortest'.",
    "The window is just two indices and a counter. I overbuilt it.",
  ],
  Stack: [
    "Monotonic stack: pop while the new element beats the top.",
    "Push indices, not values, when the answer needs distance.",
    "Write down what the stack means at every step.",
  ],
  "Binary Search": [
    "Pick the loop invariant before writing lo/hi updates.",
    "Binary search on the answer: write the feasibility check first.",
    "Off-by-one again. Use `lo < hi` and never `mid + 1` by reflex.",
  ],
  "Linked List": [
    "Dummy head node removes the special case.",
    "Draw the pointers before and after each step.",
    "Slow and fast pointers do more than detect cycles.",
  ],
  Trees: [
    "Recursion: trust the helper to handle the children.",
    "Pass bounds down instead of checking only the parent.",
    "BFS with a queue; snapshot the level size first.",
  ],
  "Heap / Prio Queue": [
    "A min-heap of size k keeps the k largest; the root is the answer.",
    "Heap push/pop is O(log n); sorting everything was overkill.",
  ],
  Backtracking: [
    "Choose, explore, un-choose. Forgetting to undo the choice breaks everything.",
    "Draw the decision tree and the duplicates become obvious.",
  ],
  Graphs: [
    "Mark visited when you enqueue, not when you pop.",
    "Build the adjacency list first, then it is a standard traversal.",
    "Topological order: track in-degrees, process zeros.",
  ],
  "1-D DP": [
    "State: best up to i. Write the recurrence in words before code.",
    "Bottom-up with two variables beats a table here.",
    "Initialise with infinity, not zero.",
  ],
  "2-D DP": [
    "Draw the table for a tiny input; the recurrence falls out.",
    "Rolling row cuts the memory in half.",
  ],
  Greedy: [
    "Prove the greedy choice is safe before coding it.",
    "Counter-example hunting saved me from a wrong greedy.",
  ],
  Intervals: [
    "Sort by start, then sweep and merge while they overlap.",
    "Compare the current start with the previous end, not the previous start.",
  ],
  "Math & Geometry": ["Work in-place with a pair of swaps; the index arithmetic is the hard part."],
  "Bit Manipulation": ["XOR cancels pairs; that is the whole trick."],
  Tries: ["Each node is a dict of children plus an end flag."],
  Recursion: ["Define the base case and the smaller input first."],
  "Advanced Graphs": ["Dijkstra with a heap; relax edges when you pop, skip stale entries."],
};
