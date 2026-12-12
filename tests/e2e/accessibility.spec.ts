import { test, expect } from "@playwright/test";
import { post, selectPersona } from "../fixtures/golden-path";

test.beforeEach(async ({ request }) => {
  await post(request, "/api/demo/reset");
});

test.afterEach(async ({ request }) => {
  await post(request, "/api/demo/reset");
});

test("landmarks, single h1, skip link, active nav state, and visible focus work across routes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  for (const path of [
    "/",
    "/ops",
    "/member",
    "/notice",
    "/market",
    "/apply",
    "/transfers",
  ]) {
    await page.goto(path);
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);

    if (path !== "/") {
      await expect(
        page.locator('nav a[aria-current="page"]'),
      ).toHaveCount(1);
    }
  }

  // Skip link is first focusable element and jumps directly to #main-content.
  await page.goto("/ops");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", {
    name: "Skip to main content",
    exact: true,
  });
  await expect(skipLink).toBeFocused();
  const skipOutline = await skipLink.evaluate(
    (el) => getComputedStyle(el).outlineStyle,
  );
  expect(skipOutline).not.toBe("none");

  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();

  // Keyboard focus on interactive controls displays a visible outline.
  const searchInput = page.getByLabel("Search room or house");
  await searchInput.focus();
  await page.keyboard.press("Tab"); // moves to Reset filters or next focusable control
  await page.keyboard.press("Shift+Tab");
  const inputOutline = await searchInput.evaluate(
    (el) => getComputedStyle(el).outlineStyle,
  );
  expect(inputOutline).not.toBe("none");
});

test("mobile drawer excludes offscreen links from tab order and supports Escape focus return", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ops");

  const sidebarVisibility = await page
    .locator("#primary-sidebar")
    .evaluate((el) => getComputedStyle(el).visibility);
  expect(sidebarVisibility).toBe("hidden");

  const openMenu = page.getByRole("button", {
    name: "Open navigation",
    exact: true,
  });
  await openMenu.focus();
  await page.keyboard.press("Enter");

  const closeButton = page
    .locator("#primary-sidebar")
    .getByRole("button", { name: "Close navigation", exact: true });
  await expect(closeButton).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(openMenu).toBeFocused();
  await expect(openMenu).toHaveAttribute("aria-expanded", "false");
});

test("dialogs and notification inbox support keyboard open, Escape dismiss, and focus restoration", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  // 1. PriorityClaimDialog on /member
  await page.goto("/member");
  await selectPersona(page, "chiara");
  const room35Trigger = page.getByRole("button", {
    name: "Room 35: Join Priority Queue",
    exact: true,
  });
  await room35Trigger.focus();
  await page.keyboard.press("Enter");
  const priorityDialog = page.getByRole("dialog", {
    name: "Room #35",
    exact: true,
  });
  await expect(priorityDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(priorityDialog).toHaveCount(0);
  await expect(room35Trigger).toBeFocused();

  // 2. NotificationInbox in topbar
  const notifTrigger = page.getByRole("button", { name: /Notifications/ });
  await notifTrigger.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("region", { name: "Your notifications", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("region", { name: "Your notifications", exact: true }),
  ).toHaveCount(0);
  await expect(notifTrigger).toBeFocused();

  // 3. SigningDialog on /apply
  await page.goto("/apply");
  await selectPersona(page, "emma");
  const signTrigger = page
    .getByRole("button", { name: /Apply & Sign room/ })
    .first();
  await signTrigger.focus();
  await page.keyboard.press("Enter");
  const signingDialog = page.getByRole("dialog");
  await expect(signingDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(signingDialog).toHaveCount(0);
  await expect(signTrigger).toBeFocused();

  // 4. ReviewDecisionDialog on /transfers (verifies no StrictMode InvalidStateError and focus return)
  const marketResponse = await request.get("/api/market/rooms");
  const market = (await marketResponse.json()) as {
    rooms: Array<{ roomId: string }>;
  };
  await post(request, "/api/transfers/express", {
    memberId: "usr_00003",
    roomId: market.rooms[0].roomId,
  });

  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/transfers");
  await selectPersona(page, "ops");
  const approveTrigger = page
    .getByRole("button", { name: "Review & approve", exact: true })
    .first();
  await approveTrigger.focus();
  await page.keyboard.press("Enter");
  const reviewDialog = page.getByRole("dialog", {
    name: "Approve transfer",
    exact: true,
  });
  await expect(reviewDialog).toBeVisible();
  expect(pageErrors).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(reviewDialog).toHaveCount(0);
  await expect(approveTrigger).toBeFocused();
});

test("failure states: loading, empty, validation, disconnected DB, geocode fallback, and 409 conflict", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  // 1. Loading & disconnected DB + retry recovery on /ops
  let failDb = true;
  await page.route("**/api/health", async (route) => {
    if (failDb) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ app: "ok", database: "disconnected" }),
      });
      return;
    }
    await route.continue();
  });
  await page.route("**/api/ops/overview", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (failDb) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Operations overview is unavailable." }),
      });
      return;
    }
    await route.continue();
  });
  await page.route("**/api/ops/rooms*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (failDb) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Vacancy data is unavailable." }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto("/ops");
  await expect(page.getByText("Loading portfolio KPIs…")).toBeVisible();
  await expect(page.getByText("Offline mode")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Operations data is unavailable." }).first(),
  ).toBeVisible();

  failDb = false;
  await page.getByRole("button", { name: "Retry query" }).first().click();
  await expect(
    page.getByRole("region", { name: "Portfolio key performance indicators" }),
  ).toBeVisible();
  await page.unroute("**/api/health");
  await page.unroute("**/api/ops/overview");
  await page.unroute("**/api/ops/rooms*");

  // 2. Empty state on /ops with filter reset recovery
  await page.goto("/ops");
  await page.getByLabel("Search room or house").fill("ZZZ-NO-MATCH-999");
  await expect(
    page.getByRole("heading", { name: "No rooms match these filters." }),
  ).toBeVisible();
  await page
    .locator(".ops-state--empty")
    .getByRole("button", { name: "Reset filters", exact: true })
    .click();
  await expect(page.locator(".ops-table tbody tr").first()).toBeVisible();

  // 3. Empty state on /transfers
  await page.goto("/transfers");
  await expect(
    page.getByRole("heading", { name: "No transfer requests yet." }),
  ).toBeVisible();

  // 4. API and form validation errors
  const badNotice = await request.post("/api/notices", {
    data: {
      memberId: "usr_01598",
      leaseId: "les_01598",
      moveoutDate: "2020-01-01",
      reason: "moving_city",
    },
  });
  expect(badNotice.status()).toBe(400);

  const badGeocode = await request.post("/api/geocode", {
    data: { address: "A", cityId: "cty_unknown" },
  });
  expect(badGeocode.status()).toBe(400);

  // Client-side form validation on /apply prevents advancing step 1 with invalid email
  await page.goto("/apply");
  await page.getByLabel("First name").fill("QA");
  await page.getByLabel("Last name").fill("Tester");
  await page.getByLabel("Email").fill("not-an-email");
  await page
    .getByRole("button", { name: "Next · House vibe →", exact: true })
    .click();
  await expect(page.getByText("01 · Your next home")).toHaveAttribute(
    "aria-current",
    "step",
  );

  // 5. Geocode failure / offline fallback keeps notice matching working
  const fallbackGeo = await request.post("/api/geocode", {
    data: { address: "Unlisted Building 999", cityId: "cty_par" },
  });
  expect(fallbackGeo.status()).toBe(200);
  expect(await fallbackGeo.json()).toMatchObject({ source: "city_hub" });

  await page.goto("/notice");
  await selectPersona(page, "ines");
  await page.getByLabel("Move-out date", { exact: true }).fill("2027-01-10");
  await page
    .getByRole("combobox", { name: /^Destination city/ })
    .selectOption("cty_par");
  await page
    .getByLabel(/Workplace or neighbourhood/)
    .fill("Unlisted Building 999");
  await page
    .getByRole("button", {
      name: "Submit notice & see next steps →",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your notice is saved.", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Address not located: distances use the city centre."),
  ).toBeVisible();

  // 6. 409 ROOM_TAKEN conflict recovery inside SigningDialog
  await post(request, "/api/demo/reset");
  await page.goto("/apply");
  await selectPersona(page, "emma");
  const poolResponse = await request.get("/api/newcomers/usr_02196/pool");
  const pool = (await poolResponse.json()) as {
    matches: Array<{ roomId: string; number: number; houseName: string }>;
  };
  const contested = pool.matches[0];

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
      name: `Apply & Sign room ${contested.number} at ${contested.houseName}`,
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

  // A rival applicant wins the exact room before Emma confirms signing.
  const rival = (await post(request, "/api/newcomers/profile", {
    firstName: "Rival",
    lastName: "Applicant",
    email: "rival@example.com",
    cityId: "cty_mad",
    moveinDate: "2027-01-10",
    budgetMin: 500,
    budgetMax: 2000,
    durationMonths: 6,
    desiredAtmosphere: "Lively",
    interests: ["Cooking"],
  })) as {
    memberId: string;
    matches: Array<{ roomId: string; applicationId: string }>;
  };
  const rivalMatch = rival.matches.find((m) => m.roomId === contested.roomId);
  expect(rivalMatch).toBeTruthy();
  await post(request, "/api/newcomers/sign", {
    memberId: rival.memberId,
    roomId: contested.roomId,
    applicationId: rivalMatch!.applicationId,
    employment: "employed",
    idDocumentNumber: "SIMULATED-RIVAL123",
    acceptedTerms: true,
  });

  await page
    .getByRole("checkbox", {
      name: "I accept the simulated lease terms and the amounts above.",
    })
    .check();
  await page.getByRole("button", { name: "Sign Lease", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Room was just claimed", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Return to room pool →", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
