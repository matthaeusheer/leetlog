import Link from "next/link";
import { LandingContainer } from "./landing-container";

const COLUMNS = [
  {
    title: "Contact",
    links: [{ label: "support@leetlog.io", href: "mailto:support@leetlog.io" }],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
];

/**
 * Contact and Legal columns centred on the page, the copyright line at the
 * right edge (one row from `sm`; stacked and centred below). Three equal grid
 * columns keep the links centred whatever the copyright's width.
 */
export function LandingFooter() {
  return (
    <footer className="border-gray-6 border-t">
      <LandingContainer className="flex flex-col items-center gap-10 py-12 sm:flex-row sm:items-start">
        <div className="hidden sm:block sm:flex-1" aria-hidden="true" />
        <div className="flex flex-wrap justify-center gap-16">
          {COLUMNS.map((column) => (
            <div key={column.title} className="flex flex-col gap-3 text-center sm:text-left">
              <h2 className="font-medium text-14 text-gray-12">{column.title}</h2>
              <ul className="flex flex-col gap-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-14 text-gray-11 transition-colors duration-150 ease-out hover:text-gray-12"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="text-center text-13 text-gray-10 sm:flex-1 sm:text-right">
          Copyright © 2026 leetlog.io. All rights reserved.
        </p>
      </LandingContainer>
    </footer>
  );
}
