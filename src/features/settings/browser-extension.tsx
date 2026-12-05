import { ChevronDown, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EXTENSION_DOWNLOAD_PATH } from "@/lib/extension-download";

type LoadPath = { browser: string; steps: readonly string[] };

/** Load unpacked from the download; docs/extension.md has the same for a local build. */
export const EXTENSION_STEPS: readonly LoadPath[] = [
  {
    browser: "Chrome",
    steps: [
      "Unzip",
      "chrome://extensions",
      "Developer mode",
      "Load unpacked",
      "the unzipped folder",
    ],
  },
  {
    browser: "Brave",
    steps: [
      "Unzip",
      "brave://extensions",
      "Developer mode",
      "Load unpacked",
      "the unzipped folder",
    ],
  },
];

/**
 * The Extension (leetlog.dev), built for this deployment's own origin by `pnpm build`.
 * Collapsed by default, like Install app.
 */
export function BrowserExtensionCard({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <details className="group bg-card-body">
        <summary className="flex cursor-pointer list-none items-start justify-between gap-4 rounded-card p-6 group-open:pb-4 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-col gap-1">
            <span className="font-semibold text-16 text-gray-12 tracking-tight">
              Browser extension
            </span>
            <span className="text-14 text-gray-11">
              leetlog.dev for Chrome and Brave logs your Attempts from LeetCode and NeetCode.
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className="mt-1 size-4 shrink-0 text-gray-10 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
            strokeWidth={1.5}
          />
        </summary>
        <div className="flex flex-col items-start gap-4 px-6 pb-6 text-14">
          <Button asChild>
            <a href={EXTENSION_DOWNLOAD_PATH} download>
              <Download strokeWidth={1.5} />
              Download
            </a>
          </Button>
          <dl className="flex flex-col gap-3">
            {EXTENSION_STEPS.map(({ browser, steps }) => (
              <div key={browser} className="flex flex-col gap-1">
                <dt className="font-medium text-gray-12">{browser}</dt>
                <dd className="break-words text-gray-11">{steps.join(" → ")}</dd>
              </div>
            ))}
          </dl>
          <p className="text-gray-11">
            Solve a problem on LeetCode or NeetCode; the Log panel opens when it's Accepted.
          </p>
        </div>
      </details>
    </Card>
  );
}
