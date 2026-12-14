import { Wordmark } from "@/components/shell/wordmark";
import { SetupCard, SetupVisual, StepPath } from "./setup-card";
import { SETUP_CARDS } from "./setup-links";

type InstallPath = { platform: string; steps: readonly string[] };

/** Browser-native install paths (ADR 0017); docs/install.md lists the same. */
export const INSTALL_STEPS: readonly InstallPath[] = [
  { platform: "iPhone / iPad (Safari, Chrome, Brave)", steps: ["Share", "Add to Home Screen"] },
  { platform: "Android (Chrome, Brave)", steps: ["⋮", "Install app"] },
  { platform: "Desktop Chrome, Edge, Brave", steps: ["Install icon in the address bar"] },
  { platform: "Mac Safari", steps: ["File", "Add to Dock"] },
];

/** No service worker, so an Installed app always loads the latest version. */
export const INSTALL_UPDATES_LINE = "Updates arrive on their own; no reinstall needed.";

/** Under the title, also while collapsed; the steps stay behind the expand. */
export const INSTALL_DESCRIPTION =
  "LeetLog on your home screen or dock, in its own window. No app store.";

/** A home screen with LeetLog's tile among the others. */
function HomeScreen() {
  return (
    <div className="grid grid-cols-4 gap-x-4 gap-y-3">
      {Array.from({ length: 8 }, (_, index) =>
        index === 5 ? (
          <span key="leetlog" className="flex flex-col items-center gap-1">
            <Wordmark className="size-10" />
            <span className="text-12 text-fg leading-none">LeetLog</span>
          </span>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed grid
          <span key={index} className="flex flex-col items-center gap-1">
            <span className="size-10 rounded-control bg-element-hover" />
            <span className="h-2 w-6 rounded-full bg-element-hover" />
          </span>
        ),
      )}
    </div>
  );
}

export function InstallAppCard({ className }: { className?: string }) {
  return (
    <SetupCard
      id={SETUP_CARDS.installApp}
      title="Install App"
      description={INSTALL_DESCRIPTION}
      visual={
        <SetupVisual>
          <HomeScreen />
        </SetupVisual>
      }
      className={className}
    >
      {/* A platform and its steps per row: side by side from sm up, in the same two columns. */}
      <dl className="flex flex-col gap-4 sm:gap-3">
        {INSTALL_STEPS.map(({ platform, steps }) => (
          <div key={platform} className="grid gap-1 sm:grid-cols-2 sm:gap-6">
            <dt className="font-medium text-fg">{platform}</dt>
            <dd>
              <StepPath steps={steps} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-13 text-fg-muted">{INSTALL_UPDATES_LINE}</p>
    </SetupCard>
  );
}
