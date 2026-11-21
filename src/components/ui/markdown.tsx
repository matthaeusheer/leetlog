"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/cn";
import { CodeBlock } from "./code-block";

/** GitHub-flavoured Markdown with Shiki code blocks, styled on the tokens. */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("markdown text-14 text-gray-12", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: ({ children: preChildren }) => <>{preChildren}</>,
          code: ({ className: codeClass, children: codeChildren }) => {
            const match = /language-(\w+)/.exec(codeClass ?? "");
            const text = String(codeChildren ?? "");
            if (match || text.includes("\n")) {
              return <CodeBlock code={text.replace(/\n$/, "")} language={match?.[1] ?? "python"} />;
            }
            return (
              <code className="rounded-chip bg-gray-3 px-1 font-mono text-13">{codeChildren}</code>
            );
          },
          a: ({ href, children: linkChildren }) => (
            <a
              href={href}
              target={href?.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
              className="text-accent-text underline-offset-2 hover:underline"
            >
              {linkChildren}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
