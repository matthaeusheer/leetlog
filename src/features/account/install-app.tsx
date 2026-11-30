import { ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/card";

export type InstallStep = { platform: string; steps: readonly string[] };

/** Browser-native install paths (ADR 0017); docs/install.md lists the same. */
export const INSTALL_STEPS: readonly InstallStep[] = [
  { platform: "iPhone / iPad (Safari, Chrome, Brave)", steps: ["Share", "Add to Home Screen"] },
  { platform: "Android (Chrome, Brave)", steps: ["⋮", "Install app"] },
  { platform: "Desktop Chrome, Edge, Brave", steps: ["Install icon in the address bar"] },
  { platform: "Mac Safari", steps: ["File", "Add to Dock"] },
];

/** No service worker, so an Installed app always loads the latest version. */
export const INSTALL_UPDATES_LINE = "Updates arrive on their own; no reinstall needed.";

/** Collapsed by default: native `<details>`, like the landing FAQ rows. */
export function InstallAppCard({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <details className="group bg-card-body">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-card p-6 font-semibold group-open:pb-4 focus-visible:-outline-offset-2 text-16 text-gray-12 tracking-tight [&::-webkit-details-marker]:hidden">
          <h2>Install app</h2>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-gray-10 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
            strokeWidth={1.5}
          />
        </summary>
        <div className="flex flex-col gap-4 px-6 pb-6 text-14">
          <dl className="flex flex-col gap-3">
            {INSTALL_STEPS.map(({ platform, steps }) => (
              <div key={platform} className="flex flex-col gap-1">
                <dt className="font-medium text-gray-12">{platform}</dt>
                <dd className="text-gray-11">{steps.join(" → ")}</dd>
              </div>
            ))}
          </dl>
          <p className="text-gray-11">{INSTALL_UPDATES_LINE}</p>
        </div>
      </details>
    </Card>
  );
}
