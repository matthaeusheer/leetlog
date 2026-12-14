import { isTestEnvironment } from "./environment";

/** The brand's dark tile, behind the "L" everywhere outside the Test environment. */
export const DARK_TILE = "#202020";

/** gray-1 from tokens.css: the app is dark by default and the marketing pages are dark-only. */
export const APP_BACKGROUND = "#111111";

/** `--env-ribbon` from tokens.css, oklch(0.55 0.19 25), in sRGB: satori cannot read CSS vars. */
const TEST_TILE = "#c92f33";

/**
 * The Installed app's name and icon tile per environment (ADR 0017), so Test environment and
 * Production installs tell apart on one home screen.
 */
export function appBrand(env: Record<string, string | undefined> = process.env) {
  return isTestEnvironment(env)
    ? { name: "LeetLog Test", tile: TEST_TILE }
    : { name: "LeetLog", tile: DARK_TILE };
}
