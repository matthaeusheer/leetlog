import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Database tests: need the local Supabase stack. Run with `pnpm test:db`.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["supabase/tests/**/*.test.ts"],
    environment: "node",
    fileParallelism: false,
  },
});
