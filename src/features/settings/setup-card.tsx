import { ArrowUpRight, ChevronDown, ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/cn";
import type { SetupCardId } from "./setup-links";

/**
 * Install App, Connect an Agent, Browser Extension: a collapsed card (native `<details>`, like the
 * landing FAQ rows) with the steps on the left and, from lg up, a small picture of the thing on the
 * right.
 */
export function SetupCard({
  id,
  title,
  badge,
  description,
  visual,
  children,
  className,
}: {
  /** `/settings#<id>` opens this card (OpenSetupCard). */
  id: SetupCardId;
  title: string;
  badge?: string;
  description: string;
  /** Decorative: hidden from assistive tech and below lg. */
  visual: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card id={id} className={cn("scroll-mt-4", className)}>
      <details className="group bg-card-body">
        <summary className="flex cursor-pointer list-none items-start justify-between gap-4 rounded-card p-6 group-open:pb-4 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-col gap-1">
            <span className="flex items-center gap-2">
              <span className="font-semibold text-16 text-gray-12 tracking-tight">{title}</span>
              {badge ? (
                <span className="inline-flex h-5 items-center rounded-chip border border-gray-6 px-2 font-medium text-12 text-gray-11">
                  {badge}
                </span>
              ) : null}
            </span>
            <span className="text-14 text-gray-11">{description}</span>
          </span>
          <ChevronDown
            aria-hidden
            className="mt-1 size-4 shrink-0 text-gray-10 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
            strokeWidth={1.5}
          />
        </summary>
        <div className="flex items-start gap-12 px-6 pb-6 text-14">
          <div className="flex min-w-0 max-w-prose flex-1 flex-col gap-6">{children}</div>
          <div aria-hidden className="ml-auto hidden w-64 shrink-0 lg:block">
            {visual}
          </div>
        </div>
      </details>
    </Card>
  );
}

/** One way in (a platform, a client, a browser): its name, an optional guide link, its steps. */
export function SetupSection({
  name,
  guide,
  children,
}: {
  name: string;
  guide?: { label: string; href: string };
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-medium text-14 text-gray-12">{name}</h3>
        {guide ? (
          <a
            href={guide.href}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-13 text-gray-11 hover:text-gray-12 hover:underline hover:underline-offset-2"
          >
            {guide.label}
            <ArrowUpRight className="size-3" strokeWidth={1.5} />
          </a>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** Steps through a UI, `Settings › Connectors › …`; the plain text keeps " → " for copy-paste. */
export function StepPath({ steps }: { steps: readonly string[] }) {
  return (
    <p className="flex flex-wrap items-center gap-x-1 gap-y-1 text-gray-11">
      {steps.map((step, index) => (
        <Fragment key={step}>
          {index > 0 ? (
            <>
              <ChevronRight aria-hidden className="size-3 text-gray-9" strokeWidth={1.5} />
              <span className="sr-only"> → </span>
            </>
          ) : null}
          <span>{step}</span>
        </Fragment>
      ))}
    </p>
  );
}

/** A command to paste in a terminal: as wide as it is, with a copy button. */
export function CommandLine({ command, className }: { command: string; className?: string }) {
  return (
    <div
      className={cn(
        "flex w-fit max-w-full items-start gap-2 rounded-control border border-gray-6 bg-gray-2 py-1 pr-1 pl-3",
        className,
      )}
    >
      <code className="min-w-0 select-all break-words py-px font-mono text-13 text-gray-12 leading-6">
        {command}
      </code>
      <CopyButton text={command} label="Copy command" />
    </div>
  );
}

/** The picture's frame: the same size and surface on every card. */
export function SetupVisual({
  children,
  bare = false,
  className,
}: {
  children: React.ReactNode;
  /** No frame: the picture is a framed thing itself (the Log panel). */
  bare?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-40 items-center justify-center overflow-hidden",
        !bare && "rounded-card border border-gray-6 bg-gray-2 p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
