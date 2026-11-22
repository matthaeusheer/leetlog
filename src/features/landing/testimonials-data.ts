/**
 * PLACEHOLDERS: every testimonial below is invented. The people, handles and
 * quotes are fictional and must be replaced with real ones before launch
 * (launch blocker, see docs/LAUNCH.md, "Content & marketing").
 *
 * This is the only place testimonial content lives, so swapping in real ones
 * is a change to this file alone.
 *
 * Launch guard: an entry is shown on the live site only when `verified: true`
 * (a real person who agreed to be quoted). With none verified, the whole
 * section is hidden. Unverified entries show in `next dev` only. To go live:
 * replace entries with real ones, set `verified: true`, and delete the
 * warning paragraph at the top of this comment once no unverified entry is left (a test enforces that,
 * and the launch preflight fails while the warning is present). The guard
 * assumes `next dev` is never deployed.
 */

export type Testimonial = {
  name: string;
  /** Without the leading "@". */
  handle: string;
  quote: string;
  /** A real person who agreed to be quoted. Unverified entries never show in production. */
  verified: boolean;
};

/** What may be shown: verified entries always, unverified ones only in `next dev`. Fails closed. */
export function visibleTestimonials(
  all: readonly Testimonial[],
  env: string | undefined,
): readonly Testimonial[] {
  return env === "development" ? all : all.filter((t) => t.verified);
}

export const testimonials: readonly Testimonial[] = [
  {
    name: "Priya Raman",
    handle: "priyaraman_ish",
    quote:
      "i used to track redo dates in a google sheet with conditional formatting that broke every time i sorted it. this just works.",
    verified: false,
  },
  {
    name: "Tomás Herrera",
    handle: "tomas_hrr",
    quote:
      "74/150 on the NeetCode list as of this morning. What actually changed for me is writing one line of reflection per attempt. When Koko Eating Bananas came back up two weeks later I knew exactly where I got stuck the first time, and it took me 12 minutes instead of 40.",
    verified: false,
  },
  {
    name: "Yusuf Demir",
    handle: "yusufdmr_",
    quote: "Clean, fast, and doesn't try to be a social network.",
    verified: false,
  },
  {
    name: "Kenji Watanabe",
    handle: "kwtnb_dev",
    quote:
      'Honestly thought this was overkill at first. Another tracker, cool. Then the redo dates started landing at the right time and I stopped forgetting problems I\'d "solved" a month earlier. Converted.',
    verified: false,
  },
  {
    name: "Lena Vogel",
    handle: "lenavgl",
    quote:
      "Saved my sliding window template once. I've pasted it into something like 30 problems since.",
    verified: false,
  },
  {
    name: "Adaeze Okafor",
    handle: "daze_codes",
    quote:
      'The graph view is the first time I actually saw that a bunch of my "binary search" problems were really the same monotonic-condition trick. Linked them all to one pattern and it finally clicked.',
    verified: false,
  },
  {
    name: "Marcus Bell",
    handle: "mbell_swe",
    quote:
      "Got the offer. Onsite was four rounds and two of the problems were ones I'd redone at least twice in here. Not a coincidence.",
    verified: false,
  },
  {
    name: "Sofía Castillo",
    handle: "sofi.castle",
    quote: "the keyboard shortcuts are the reason i actually log stuff. g t, type, done",
    verified: false,
  },
  {
    name: "Hana Kim",
    handle: "hanakim_builds",
    quote:
      'Bootcamp grad here. The hardest part of LeetCode for me was never knowing if I was getting better. Splitting "solved with hints" from a clean solve answered that: three months in, my clean Mediums went from 2 to 31.',
    verified: false,
  },
  {
    name: "Arjun Mehta",
    handle: "arjun_m42",
    quote:
      "Only complaint is that I found it at problem 90 and not problem 1. Backfilled everything in an evening though.",
    verified: false,
  },
  {
    name: "Chloé Martin",
    handle: "chloe_mrtn",
    quote:
      "Redid Course Schedule on the 14th, three weeks after the first try. 18 minutes this time vs 50. Seeing both attempts next to each other is weirdly motivating.",
    verified: false,
  },
  {
    name: "Seun Adeyemi",
    handle: "seun_adeyemi_",
    quote:
      'ok the topic colors are nice but what sold me is that attempts are separate from problems. failing something twice and then getting it is an actual story now, not one row that says "solved".',
    verified: false,
  },
];

/** Deal quotes round-robin into at most `count` columns, never leaving one empty. */
export function dealColumns<T>(items: readonly T[], count: number): T[][] {
  const columns: T[][] = Array.from({ length: Math.min(count, items.length) }, () => []);
  items.forEach((item, index) => {
    columns[index % columns.length].push(item);
  });
  return columns;
}
