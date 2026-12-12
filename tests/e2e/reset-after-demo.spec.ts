import { test, expect } from "@playwright/test";
import { prisma } from "../../src/lib/prisma";
import {
  post,
  prepareStage,
  sourceFingerprint,
  assertWorkflowCleared,
  selectPersona,
} from "../fixtures/golden-path";

test.beforeEach(async ({ request }) => {
  await post(request, "/api/demo/reset");
});
test.afterEach(async ({ request }) => {
  await post(request, "/api/demo/reset");
});
test.afterAll(async () => {
  await prisma.$disconnect();
});
for (const [index, stage] of [
  "newcomer profile",
  "notice",
  "swap",
  "promotion",
  "newcomer signing",
  "retention",
].entries()) {
  test(`Reset Demo restores all supplied rows after ${stage}`, async ({
    page,
    request,
  }) => {
    const baseline = await sourceFingerprint();
    await prepareStage(request, index);
    await page.goto("/ops");
    await page.getByRole("button", { name: "Reset demo", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Demo reset", exact: true }),
    ).toBeVisible();
    await assertWorkflowCleared();
    expect(await sourceFingerprint()).toEqual(baseline);
    await post(request, "/api/demo/reset");
    expect(await sourceFingerprint()).toEqual(baseline);
    await assertWorkflowCleared();
  });
}
test("Reset Demo clears the signed confirmation without a manual page reload", async ({
  page,
  request,
}) => {
  await prepareStage(request, 4);
  await page.goto("/apply");
  await selectPersona(page, "emma");
  await expect(
    page.getByRole("heading", { name: "Your lease is signed", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Demo reset", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Your lease is signed", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Apply & Sign room/ }).first(),
  ).toBeVisible();
});
