"use client";

import { Check, Download } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardFooter } from "@/components/ui/card";
import { PROBLEM_SITES, type ProblemSite } from "@/lib/extension/problem-facts";
import { EXTENSION_DOWNLOAD_PATH } from "@/lib/extension-download";
import { useExtensionPresence } from "./use-extension";

const SITE_NAME: Record<ProblemSite, string> = { leetcode: "LeetCode", neetcode: "NeetCode" };

/** Settings → Import (#476): when each site was last imported, the Extension's state, Import. */
export function ImportCard({
  lastImported,
  className,
}: {
  /** Per site, the last import's date as the user reads it ("Dec 6, 2026"). */
  lastImported: Partial<Record<ProblemSite, string>>;
  className?: string;
}) {
  const extension = useExtensionPresence();
  return (
    <Card id="import" className={className}>
      <CardBody
        title={
          <span className="flex items-center gap-2">
            Import <Badge>Beta</Badge>
          </span>
        }
        description="Your LeetCode and NeetCode history, read by the Browser Extension. Running it again brings in only what's new."
      >
        <div className="divide-y divide-line rounded-control border border-line">
          {PROBLEM_SITES.map((site) => (
            <div key={site} className="flex items-center gap-4 px-4 py-3 text-14">
              <span className="w-col-sm font-medium text-fg">{SITE_NAME[site]}</span>
              <span className="flex-1 text-13 text-fg-muted">
                {lastImported[site] ? `Last imported ${lastImported[site]}` : "Never imported"}
              </span>
            </div>
          ))}
        </div>
      </CardBody>
      <CardFooter>
        <span className="hidden min-h-8 items-center gap-1 sm:flex">
          {extension === "ready" ? (
            <>
              <Check className="size-4" strokeWidth={1.5} />
              Browser Extension installed
            </>
          ) : extension === "missing" ? (
            <a
              href={EXTENSION_DOWNLOAD_PATH}
              download
              className="flex items-center gap-1 hover:text-fg"
            >
              <Download className="size-4" strokeWidth={1.5} />
              Get the Browser Extension
            </a>
          ) : null}
        </span>
        <span className="sm:hidden">Import needs the Browser Extension on a computer.</span>
        <Button variant="primary" asChild className="hidden sm:inline-flex">
          <Link href="/import">Import</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
