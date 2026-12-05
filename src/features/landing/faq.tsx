import { ChevronDown } from "lucide-react";
import { LandingContainer } from "./landing-container";

export type FaqItem = { question: string; answer: string };

/** Answers follow GLOSSARY.md (Plans, Demo, Installed app) and the pricing cards. */
export const FAQ: readonly FaqItem[] = [
  {
    question: "But... Why?",
    answer:
      "Getting good at LeetCode is not about grinding hundreds of problems. It is about knowing the patterns, applying them, and building a toolbox you can connect. There is no shortcut, that knowledge grows one problem at a time, and no platform helps you build it. You only get there by building and expanding that knowledge yourself, step by step, not by consuming someone else's. That is the gap LeetLog fills.",
  },
  {
    question: "Is LeetCode still relevant in 2026?",
    answer:
      "Yes. It is the foundation, and tech interviews still test it. Companies are adding AI-assisted coding sessions to their loops, but they still expect solid problem solving: reading a problem, spotting the pattern and writing the solution yourself.",
  },
  {
    question: "What is LeetLog?",
    answer:
      "A personal log for LeetCode practice. You record the problems you attempt, how each sitting went, and the templates and patterns that solve them, so the next problem starts from what you already know.",
  },
  {
    question: "Is LeetLog free?",
    answer:
      "Yes. The Free plan costs nothing, needs no card and does not expire. It covers up to 20 problems, with unlimited attempts, templates and patterns. At 20 you can no longer add new problems, but nothing is hidden or deleted and you keep logging attempts, templates and patterns. Upgrade to Pro or Lifetime to add more.",
  },
  {
    question: "What are templates and patterns?",
    answer:
      "Patterns are the ideas that recur across problems, such as two pointers or sliding window. Templates are your own reusable code for them. Link a solve to the template and pattern behind it and you can see which ones you really use.",
  },
  {
    question: "Should I choose Pro or Lifetime?",
    answer:
      "Pro is $5 a month with no problem limit and can be cancelled at any time. Lifetime is a single $100 payment that gives you Pro forever. If you buy Lifetime while on Pro, your subscription ends at once and the remaining time is not refunded.",
  },
  {
    question: "Can I get a refund?",
    answer: "No. Free is there so you can try LeetLog properly first, so we do not offer refunds.",
  },
  {
    question: "What happens to my data if I cancel Pro?",
    answer:
      "You return to Free and keep everything. If you have more than 20 problems you can still add attempts, but not new problems until you are back at 20 or upgrade again.",
  },
  {
    question: "Can I try LeetLog without an account?",
    answer:
      "Use Try the demo to explore the real app with a sample log. It is read-only and needs no sign-up.",
  },
  {
    question: "Can I install LeetLog as an app?",
    answer:
      "Yes, install it from your browser with Add to Home Screen or Install app, no app store needed, and find the steps under Settings → Install App once you log in.",
  },
  {
    question: "Can I use LeetLog with Claude or another AI agent?",
    answer:
      "Yes. LeetLog has an MCP server: connect Claude, Claude Code or any MCP client, allow it once, and it can read your log, talk your templates through with you and save what you learned. The steps are under Settings → Connect an Agent once you log in.",
  },
  {
    question: "Is there a browser extension?",
    answer:
      "Yes. leetlog.dev for Chrome and Brave logs your Attempts from LeetCode and NeetCode; the download and steps are under Settings → Browser Extension once you log in.",
  },
  {
    question: "Is LeetLog affiliated with LeetCode?",
    answer:
      "No. LeetLog is an independent tool for keeping track of your own practice. LeetCode is a trademark of its owner.",
  },
];

/**
 * Native `<details>` rows, collapsed by default: keyboard and screen-reader
 * accessible, and they work before any JavaScript has loaded. Hairline rows,
 * no cards.
 */
export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="py-16">
      <LandingContainer className="flex flex-col gap-8">
        <h2 id="faq-title" className="font-semibold text-20 text-gray-12 tracking-tight">
          Frequently asked questions
        </h2>
        <div className="flex flex-col border-gray-6 border-t">
          {FAQ.map((item) => (
            <details key={item.question} className="group border-gray-6 border-b">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-control py-4 font-medium text-16 text-gray-12 [&::-webkit-details-marker]:hidden">
                {item.question}
                <ChevronDown
                  aria-hidden
                  className="size-4 shrink-0 text-gray-10 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                  strokeWidth={1.5}
                />
              </summary>
              <p className="max-w-prose pb-4 text-14 text-gray-11">{item.answer}</p>
            </details>
          ))}
        </div>
      </LandingContainer>
    </section>
  );
}
