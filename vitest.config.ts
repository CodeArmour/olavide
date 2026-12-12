import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Integration files share the seeded MySQL database and Reset Demo clears
    // workflow tables globally; parallel files can erase another test's state.
    fileParallelism: false,
  },
});
