import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: [
      "**/node_modules/**",
      "**/.next/**",
      "tests/e2e/golden-path.spec.ts",
      "tests/e2e/reset-after-demo.spec.ts",
      "tests/e2e/responsive.spec.ts",
      "tests/e2e/accessibility.spec.ts",
      "tests/e2e/overview-access.spec.ts",
      "tests/e2e/transfer-review-access.spec.ts",
      "tests/e2e/saved-pool-access.spec.ts",
    ],
    environment: "node",
    // Integration files share the seeded MySQL database and Reset Demo clears
    // workflow tables globally; parallel files can erase another test's state.
    fileParallelism: false,
  },
});
