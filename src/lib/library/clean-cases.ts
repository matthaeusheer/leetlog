/**
 * Inputs for the text floors and what each becomes once cleaned. Shared by the unit test of
 * `cleanText` and the database test of `public.library_clean`, so the two cannot drift apart.
 */
export const CLEAN_CASES: [input: string, cleaned: string][] = [
  ["  hello  ", "hello"],
  ["\t\t", ""],
  ["\n \n", ""],
  ["​​​", ""],
  ["﻿⁠ ㅤ", ""],
  ["a​b  c\t\td", "ab c d"],
  ["x y", "x y"],
  ["line one\nline two", "line one line two"],
];

/** Recall answers the floor must refuse (each looks long enough to a plain length check). */
export const THIN_RECALLS = [
  "",
  "too short",
  "a b c",
  `a​ b​ c​${"​".repeat(30)}`,
  "aaaaaaaaaaaaaaaaaaaa b c",
  `${"​".repeat(40)}`,
];
