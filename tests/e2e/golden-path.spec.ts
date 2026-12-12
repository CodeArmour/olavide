import { test, expect } from "@playwright/test";
import { prisma } from "../../src/lib/prisma";
import { post, selectPersona } from "../fixtures/golden-path";

test.beforeEach(async ({ request }) => {
  await post(request, "/api/demo/reset");
});
test.afterEach(async ({ request }) => {
  await post(request, "/api/demo/reset");
});
test.afterAll(async () => {
  await prisma.$disconnect();
});

test("Ines → Chiara → Emma completes from the UI with exactly two Olavide attributions", async ({
  page,
}) => {
  await page.goto("/ops");
  await expect(page.getByText("No attributions", { exact: true })).toBeVisible();
  await selectPersona(page, "chiara");
  await page.getByRole("link", { name: "Member Hub", exact: true }).click();
  await page
    .getByRole("button", { name: "Room 35: Join Priority Queue", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Join Priority Queue", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Room #35", exact: true }),
  ).toHaveCount(0);
  await selectPersona(page, "ines");
  await page.getByRole("link", { name: "Give Notice", exact: true }).click();
  await page.getByLabel("Move-out date", { exact: true }).fill("2027-01-10");
  await page
    .getByRole("combobox", { name: /What.s changing/ })
    .selectOption("moving_city");
  await page
    .getByRole("combobox", { name: /^Destination city/ })
    .selectOption("cty_par");
  await page
    .getByRole("button", {
      name: "Submit notice & see next steps →",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your notice is saved.", exact: true }),
  ).toBeVisible();
  await selectPersona(page, "chiara");
  await page.getByRole("link", { name: "Member Hub", exact: true }).click();
  await page
    .getByRole("button", { name: "1-Click Express Transfer", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm room swap", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "6-Month Cooldown Active", exact: true }),
  ).toBeVisible();
  await selectPersona(page, "ines");
  await page.getByRole("link", { name: "Give Notice", exact: true }).click();
  await page
    .getByRole("article")
    .filter({ hasText: "Saint Maur 55" })
    .getByRole("button", { name: "1-Click Express Transfer", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm room swap", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Your new lease is signed.",
      exact: true,
    }),
  ).toBeVisible();
  await selectPersona(page, "ops");
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await page.getByRole("combobox", { name: /^City/ }).selectOption("cty_mad");
  await page.getByRole("combobox", { name: /^House/ }).selectOption("hse_022");
  await page.getByLabel("Search room or house").fill("#18");
  await page
    .getByRole("button", {
      name: "Fast-forward 48h → Open Market",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "View candidates for room 18 at Olavide 12",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("region", { name: "Room candidates", exact: true }),
  ).toContainText("Emma Dupont");
  await page.setViewportSize({ width: 390, height: 844 });
  const bounds = await page
    .getByRole("region", { name: "Room candidates", exact: true })
    .boundingBox();
  expect(bounds!.width).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1280, height: 900 });
  await selectPersona(page, "emma");
  await page.getByRole("link", { name: "Find a home", exact: true }).click();
  await page.getByRole("button", { name: /Notifications/ }).click();
  await expect(
    page.getByRole("region", { name: "Your notifications" }),
  ).toContainText("Olavide 12");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Next · House vibe →", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Save preferences & find rooms →",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "Apply & Sign room 18 at Olavide 12",
      exact: true,
    })
    .click();
  await page
    .getByRole("checkbox", { name: "These contact details are correct." })
    .check();
  await page
    .getByRole("combobox", { name: /^Employment status/ })
    .selectOption("employed");
  await page
    .getByRole("button", { name: "Next · Review lease →", exact: true })
    .click();
  await page
    .getByRole("checkbox", {
      name: "I accept the simulated lease terms and the amounts above.",
    })
    .check();
  await page.getByRole("button", { name: "Sign Lease", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Your lease is signed", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Back to your application →", exact: true })
    .click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Your lease is signed", exact: true }),
  ).toBeVisible();
  const cascades = await prisma.roomCascade.findMany({
    where: { houseId: "hse_022" },
  });
  expect(cascades).toHaveLength(2);
  expect(cascades).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        roomId: "rom_0490",
        stage: "attributed",
        attributedToMemberId: "usr_01553",
      }),
      expect.objectContaining({
        roomId: "rom_0473",
        stage: "attributed",
        attributedToMemberId: "usr_02196",
      }),
    ]),
  );
  for (const c of cascades)
    expect(
      await prisma.lease.count({
        where: { roomId: c.roomId, status: "signed" },
      }),
    ).toBe(1);
  expect(
    await prisma.exitNotice.findFirst({ where: { memberId: "usr_01598" } }),
  ).toMatchObject({ status: "retained_transfer" });
  await selectPersona(page, "ops");
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  // Madrid rooms 1300+880 and Paris destination930 are the actual monthly-rent proxy.
  await expect(page.getByText("€3,110", { exact: true })).toBeVisible();
});
