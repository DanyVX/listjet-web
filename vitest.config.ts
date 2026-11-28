import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    // This suite uses node:test and runs separately under Node 24.
    exclude: [...configDefaults.exclude, "tests/hci-offline.test.mjs"],
  },
});
