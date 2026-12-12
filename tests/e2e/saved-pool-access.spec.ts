import { test, expect } from "@playwright/test";
import { post, prepareStage, selectPersona } from "../fixtures/golden-path";
import { prisma } from "../../src/lib/prisma";

test.beforeEach(async ({ request }) => { await post(request, "/api/demo/reset"); });
test.afterEach(async ({ request }) => { await post(request, "/api/demo/reset"); });
test.afterAll(async () => { await prisma.$disconnect(); });

test("a pushed room is visible from its notification and after reload without saving again", async ({ page, request }) => {
  await prepareStage(request, 3);
  await page.goto("/member");
  await selectPersona(page, "emma");
  await page.getByRole("button", { name: /Notifications/ }).click();
  await page.getByRole("region", { name: "Your notifications" }).getByRole("link", { name: /View room pool/ }).first().click();
  const sign = page.getByRole("button", { name: "Apply & Sign room 18 at Olavide 12", exact: true });
  await expect(sign).toBeVisible();
  await page.reload();
  await expect(sign).toBeVisible();
});

test("the first watcher can decline during House Dibs and the action disappears", async ({ page, request }) => {
  await prepareStage(request, 1);
  await page.goto("/member");
  await selectPersona(page, "chiara");
  await page.getByRole("button", { name: "Room 35: Cancel priority claim", exact: true }).click();
  await page.getByRole("button", { name: "Cancel priority claim", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Room #35", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Room 35: Cancel priority claim", exact: true })).toHaveCount(0);
});
