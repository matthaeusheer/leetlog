import type * as React from "react";
import { LandingContainer } from "./landing-container";

/**
 * A plain text legal page (/privacy, /terms) inside the landing frame: title,
 * last-updated date, a draft note, then `LegalSection`s at a readable width.
 */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  /** ISO date, e.g. "2026-11-21". */
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <LandingContainer className="py-16">
      <article className="flex max-w-prose flex-col gap-8">
        <header className="flex flex-col gap-3">
          <h1 className="font-semibold text-24 text-gray-12 tracking-tight">{title}</h1>
          <p className="text-13 text-gray-10">
            Last updated <time dateTime={updated}>{formatDate(updated)}</time>
          </p>
          <p className="rounded-card border border-gray-6 bg-gray-2 px-4 py-3 text-13 text-gray-11">
            Draft: placeholder text, not yet legally reviewed.
          </p>
        </header>
        {children}
      </article>
    </LandingContainer>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium text-16 text-gray-12 tracking-tight">{title}</h2>
      <div className="flex flex-col gap-3 text-14 text-gray-11 leading-relaxed">{children}</div>
    </section>
  );
}

/** A bulleted list inside a `LegalSection`. */
export function LegalList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-4">
      {items.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static list, never reordered
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function SupportEmail() {
  return (
    <a href="mailto:support@leetlog.io" className="text-accent-text underline underline-offset-2">
      support@leetlog.io
    </a>
  );
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
