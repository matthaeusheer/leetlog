import { Download } from "lucide-react";
import { Wordmark } from "@/components/shell/wordmark";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ProblemName } from "@/components/ui/problem-name";
import { difficultyTint } from "@/lib/enums";
import { EXTENSION_DOWNLOAD_PATH } from "@/lib/extension-download";
import { SetupCard, SetupSection, SetupVisual } from "./setup-card";
import { SETUP_CARDS } from "./setup-links";

/** 1-D DP's hue (docs/design.md), as on the landing page's Extension section. */
const TOPIC_HUE = 280;

/**
 * Load unpacked from the download (Chrome, Brave); docs/extension.md has the same for a local
 * build. `code`: what to type, set in mono.
 */
export const EXTENSION_STEPS: readonly { text: string; code?: string }[] = [
  { text: "Unzip the download" },
  { text: "Open", code: "chrome://extensions" },
  { text: "Turn on Developer mode" },
  { text: "Load unpacked → the unzipped folder" },
  { text: "Optional: pin leetlog.dev from the puzzle icon in the toolbar" },
];

export const EXTENSION_BRAVE = { text: "Brave: the same steps in", code: "brave://extensions" };

/** Why Beta: no store listing yet, so it loads in Developer mode. */
export const EXTENSION_BETA = "Not in the Chrome Web Store yet, so it loads in Developer mode.";

/** The Log panel in small, as the Extension opens it on a problem page. */
function MiniPanel() {
  return (
    <div className="flex w-full flex-col overflow-hidden rounded-card border border-gray-6 bg-gray-1 text-12 shadow-popover">
      <span className="flex h-6 items-center gap-1 border-gray-6 border-b px-2 font-semibold text-gray-12">
        <Wordmark className="size-3" />
        LeetLog
      </span>
      <span className="flex flex-col gap-1 border-gray-6 border-b px-2 py-2">
        <ProblemName name="Climbing Stairs" number={70} align={false} className="text-gray-12" />
        <span className="flex items-center gap-2">
          <Chip appearance="text" tint={difficultyTint.Easy}>
            Easy
          </Chip>
          <Chip tint={TOPIC_HUE}>1-D DP</Chip>
        </span>
      </span>
      <span className="flex flex-col gap-2 p-2">
        <span className="grid grid-cols-2 gap-2">
          <span className="h-4 rounded-chip border border-gray-6" />
          <span className="h-4 rounded-chip border border-gray-6" />
        </span>
        <span className="h-4 rounded-chip bg-gray-12" />
      </span>
    </div>
  );
}

/**
 * The Extension (leetlog.dev), built for this deployment's own origin by `pnpm build`.
 * Collapsed by default, like Install App.
 */
export function BrowserExtensionCard({ className }: { className?: string }) {
  return (
    <SetupCard
      id={SETUP_CARDS.browserExtension}
      title="Browser Extension"
      badge="Beta"
      description="Logs your Attempts from LeetCode and NeetCode the moment they're Accepted. For Chrome and Brave."
      visual={
        <SetupVisual bare>
          <MiniPanel />
        </SetupVisual>
      }
      className={className}
    >
      <div className="flex flex-col items-start gap-2">
        <Button asChild>
          <a href={EXTENSION_DOWNLOAD_PATH} download>
            <Download strokeWidth={1.5} />
            Download
          </a>
        </Button>
        <p className="text-13 text-gray-11">{EXTENSION_BETA}</p>
      </div>
      <SetupSection name="Chrome">
        <ol className="flex flex-col gap-2">
          {EXTENSION_STEPS.map(({ text, code }, index) => (
            <li key={text} className="flex items-baseline gap-3 text-gray-11">
              <span className="w-4 shrink-0 text-right text-13 text-gray-10 tabular-nums">
                {index + 1}
              </span>
              <span>
                {text}
                {code ? <code className="ml-1 font-mono text-13 text-gray-12">{code}</code> : null}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-13 text-gray-11">
          {EXTENSION_BRAVE.text}{" "}
          <code className="font-mono text-gray-12">{EXTENSION_BRAVE.code}</code>
        </p>
      </SetupSection>
      <p className="text-13 text-gray-11">
        Solve a problem on LeetCode or NeetCode; the Log panel opens when it's Accepted.
      </p>
    </SetupCard>
  );
}
