import { test, expect } from "@playwright/test";
import { DEMO_PERSONAS } from "../../src/lib/hero-personas";
import { PERSONA_STORAGE_KEY } from "../../src/lib/persona-storage";
import { selectPersona } from "../fixtures/golden-path";

for (const persona of DEMO_PERSONAS.filter((p) => p.kind !== "ops")) {
  test(`${persona.id} cannot open Transfer review or fetch its queue`, async ({ page }) => {
    await page.addInitScript(({ key, id }) => {
      window.localStorage.setItem(key, id);
    }, { key: PERSONA_STORAGE_KEY, id: persona.id });
    const queueReads: string[] = [];
    page.on("request", (request) => {
      if (/\/api\/ops\/reviews(\?|$)/.test(request.url())) {
        queueReads.push(request.url());
      }
    });
    await page.goto("/transfers");
    await expect(page).toHaveURL(persona.kind === "newcomer" ? /\/apply$/ : /\/member$/);
    await expect(page.getByRole("combobox", { name: "Switch demo persona" })).toHaveValue(persona.id);
    await expect(page.getByRole("link", { name: "Transfer review", exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Human Review Queue", exact: true })).toHaveCount(0);
    expect(queueReads).toEqual([]);
  });
}

test("Ops retains Transfer review access and switching to a member leaves the queue", async ({ page }) => {
  await page.goto("/transfers");
  await expect(page.getByRole("heading", { name: "Human Review Queue", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Transfer review", exact: true })).toBeVisible();
  await expect(page.getByText("Loading transfer reviews…", { exact: true })).toHaveCount(0);
  await page.screenshot({ path: "docs/screenshots/employee-transfer-review/employee-desktop.png", animations: "disabled" });
  await selectPersona(page, "ines");
  await expect(page).toHaveURL(/\/member$/);
  await expect(page.getByRole("link", { name: "Transfer review", exact: true })).toHaveCount(0);
  await selectPersona(page, "ops");
  await page.getByRole("link", { name: "Transfer review", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Human Review Queue", exact: true })).toBeVisible();
});

test("mobile members see neither employee page in navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/member");
  await selectPersona(page, "ines");
  await page.getByRole("button", { name: "Open navigation", exact: true }).click();
  await expect(page.locator("#primary-sidebar").getByRole("button", { name: "Close navigation", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Overview", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Transfer review", exact: true })).toHaveCount(0);
  await page.screenshot({ path: "docs/screenshots/employee-transfer-review/member-mobile.png", animations: "disabled" });
});
