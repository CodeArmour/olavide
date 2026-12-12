import { test, expect } from "@playwright/test";
import { DEMO_PERSONAS } from "../../src/lib/hero-personas";
import { PERSONA_STORAGE_KEY } from "../../src/lib/persona-storage";
import { selectPersona } from "../fixtures/golden-path";

for (const persona of DEMO_PERSONAS.filter((p) => p.kind !== "ops")) {
  test(`${persona.id} cannot open Overview or fetch portfolio data on a fresh page`, async ({ page }) => {
    await page.addInitScript(({ key, id }) => {
      window.localStorage.setItem(key, id);
    }, { key: PERSONA_STORAGE_KEY, id: persona.id });
    const portfolioReads: string[] = [];
    page.on("request", (request) => {
      if (/\/api\/ops\/(overview|rooms)(\?|$)/.test(request.url())) {
        portfolioReads.push(request.url());
      }
    });

    await page.goto("/ops");
    await expect(page).toHaveURL(persona.kind === "newcomer" ? /\/apply$/ : /\/member$/);
    await expect(page.getByRole("combobox", { name: "Switch demo persona" })).toHaveValue(persona.id);
    await expect(page.getByRole("link", { name: "Overview", exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Operations overview", exact: true })).toHaveCount(0);
    expect(portfolioReads).toEqual([]);
  });
}

test("an employee can use Overview and switching to a member immediately leaves it", async ({ page }) => {
  await page.goto("/ops");
  await expect(page.getByRole("heading", { name: "Operations overview", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Overview", exact: true })).toBeVisible();
  await expect(page.getByText("Loading portfolio KPIs…", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Loading vacancy rows…", { exact: true })).toHaveCount(0);
  await page.screenshot({ path: "docs/screenshots/employee-overview/employee-desktop.png", animations: "disabled" });
  await selectPersona(page, "ines");
  await expect(page).toHaveURL(/\/member$/);
  await expect(page.getByRole("link", { name: "Overview", exact: true })).toHaveCount(0);
  await selectPersona(page, "ops");
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Operations overview", exact: true })).toBeVisible();
});

test("the mobile navigation also hides Overview from members", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/member");
  await selectPersona(page, "ines");
  await page.getByRole("button", { name: "Open navigation", exact: true }).click();
  await expect(page.locator("#primary-sidebar").getByRole("button", { name: "Close navigation", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Overview", exact: true })).toHaveCount(0);
  await page.screenshot({ path: "docs/screenshots/employee-overview/member-mobile.png", animations: "disabled" });
});
