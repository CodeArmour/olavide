import { test, expect, type Page } from "@playwright/test";
import { post, selectPersona } from "../fixtures/golden-path";

const VIEWPORTS = [
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "laptop-1024", width: 1024, height: 768 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

const ROUTES = [
  { path: "/", persona: "ops", readyHeading: "Vacancy, matched in motion." },
  { path: "/ops", persona: "ops", readyHeading: "Operations overview" },
  {
    path: "/member",
    persona: "chiara",
    readyHeading: "Know the house before you move.",
  },
  { path: "/notice", persona: "ines", readyHeading: "Your next chapter." },
  { path: "/market", persona: "emma", readyHeading: "Live Market" },
  { path: "/apply", persona: "emma", readyHeading: "Your home. Your people." },
  { path: "/transfers", persona: "ops", readyHeading: "Human Review Queue" },
] as const;

async function expectNoHorizontalOverflow(page: Page, context: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `${context}: document scrollWidth (${metrics.scrollWidth}) exceeded clientWidth (${metrics.clientWidth})`,
  ).toBeLessThanOrEqual(metrics.clientWidth);
}

test.beforeEach(async ({ request }) => {
  await post(request, "/api/demo/reset");
});

test.afterEach(async ({ request }) => {
  await post(request, "/api/demo/reset");
});

for (const viewport of VIEWPORTS) {
  test(`all primary views render cleanly without overflow at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });

    for (const route of ROUTES) {
      await page.goto(route.path);
      await selectPersona(page, route.persona);
      await expect(
        page.getByRole("heading", { name: route.readyHeading }).first(),
      ).toBeVisible();
      // Wait for primary async loaders to settle before measuring layout.
      await expect(page.getByText(/Loading /)).toHaveCount(0);

      await expectNoHorizontalOverflow(page, `${viewport.name} ${route.path}`);

      if (viewport.width < 768) {
        await expect(
          page.getByRole("button", { name: "Open navigation", exact: true }),
        ).toBeVisible();
      } else {
        await expect(
          page.getByRole("navigation", {
            name: "Workspace navigation",
            exact: true,
          }),
        ).toBeVisible();
      }
    }
  });
}

test("mobile drawer, dialogs, and candidate panel fit inside 390px viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  // 1. Mobile navigation drawer opens, keeps Reset demo reachable, and closes cleanly.
  await page.goto("/ops");
  await expect(page.getByText(/Loading /)).toHaveCount(0);
  const openMenu = page.getByRole("button", {
    name: "Open navigation",
    exact: true,
  });
  await openMenu.click();
  await expect(openMenu).toHaveAttribute("aria-expanded", "true");
  const resetButton = page.getByRole("button", {
    name: "Reset demo",
    exact: true,
  });
  await expect(resetButton).toBeVisible();
  const resetBox = await resetButton.boundingBox();
  expect(resetBox!.x + resetBox!.width).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Close navigation" }).first().click();
  await expect(openMenu).toHaveAttribute("aria-expanded", "false");

  // 2. Expanded CandidatePanel stays within 390px width without causing horizontal page overflow.
  await page.getByRole("combobox", { name: /^City/ }).selectOption("cty_mad");
  await page.getByRole("combobox", { name: /^House/ }).selectOption("hse_022");
  await page.getByRole("button", { name: /View candidates for room/ }).first().click();
  const panel = page.getByRole("region", {
    name: "Room candidates",
    exact: true,
  });
  await expect(panel).toBeVisible();
  const panelBox = await panel.boundingBox();
  expect(panelBox!.width).toBeLessThanOrEqual(390);
  await expectNoHorizontalOverflow(page, "mobile-390 candidate panel");

  // 3. PriorityClaimDialog fits cleanly inside 390px.
  await page.goto("/member");
  await selectPersona(page, "chiara");
  await page
    .getByRole("button", { name: "Room 35: Join Priority Queue", exact: true })
    .click();
  const priorityDialog = page.getByRole("dialog", {
    name: "Room #35",
    exact: true,
  });
  await expect(priorityDialog).toBeVisible();
  const priorityBox = await priorityDialog.boundingBox();
  expect(priorityBox!.width).toBeLessThanOrEqual(390);
  await expect(
    priorityDialog.getByRole("button", {
      name: "Join Priority Queue",
      exact: true,
    }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(priorityDialog).toHaveCount(0);

  // 4. SigningDialog fits cleanly inside 390px and primary submit button is visible.
  await page.goto("/apply");
  await selectPersona(page, "emma");
  await page
    .getByRole("button", { name: /Apply & Sign room/ })
    .first()
    .click();
  const signingDialog = page.getByRole("dialog");
  await expect(signingDialog).toBeVisible();
  const signingBox = await signingDialog.boundingBox();
  expect(signingBox!.width).toBeLessThanOrEqual(390);
  await expect(
    signingDialog.getByRole("button", {
      name: "Next · Review lease →",
      exact: true,
    }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(signingDialog).toHaveCount(0);
});
