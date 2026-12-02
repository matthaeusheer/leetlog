import { join } from "node:path";

/** Everything a run leaves behind; CI uploads the whole folder. Git-ignored. */
export const RESULTS_DIR = "e2e-results";
/** Named step screenshots: <test>/<nn>-<step>.png. */
export const SCREENSHOTS_DIR = join(RESULTS_DIR, "screenshots");
