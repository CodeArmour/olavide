import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { prisma } from "../../src/lib/prisma";

export async function post(
  api: APIRequestContext,
  path: string,
  data?: unknown,
) {
  const response = await api.post(path, { data });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}
export async function selectPersona(page: Page, id: string) {
  const picker = page.getByRole("combobox", { name: "Switch demo persona" });
  await expect(picker).toBeEnabled();
  await picker.selectOption(id);
}
// Test-only setup uses the same HTTP contracts; the golden-path spec drives UI.
export async function prepareStage(api: APIRequestContext, stage: number) {
  if (stage === 0) {
    await post(api, "/api/newcomers/profile", {
      firstName: "Replay",
      lastName: "Guest",
      email: "replay@example.com",
      cityId: "cty_mad",
      moveinDate: "2027-01-10",
      budgetMin: 600,
      budgetMax: 1200,
      durationMonths: 6,
      desiredAtmosphere: "Lively",
      interests: ["Cooking"],
    });
    return;
  }
  await post(api, "/api/priority-claims", {
    memberId: "usr_01553",
    roomId: "rom_0490",
  });
  const notice = await post(api, "/api/notices", {
    memberId: "usr_01598",
    leaseId: "les_01598",
    reason: "moving_city",
    targetCityId: "cty_par",
    moveoutDate: "2027-01-10",
  });
  if (stage === 1) return;
  const swap = await post(api, "/api/transfers/express", {
    memberId: "usr_01553",
    roomId: "rom_0490",
  });
  if (stage === 2) return;
  await post(api, `/api/ops/cascades/${swap.child.id}/fast-forward`, {});
  if (stage === 3) return;
  const offers = await prisma.roomProposal.findMany({
    where: { memberId: "usr_02196", roomId: "rom_0473", status: "proposed" },
  });
  expect(offers).toHaveLength(1);
  await post(api, "/api/newcomers/sign", {
    memberId: "usr_02196",
    roomId: "rom_0473",
    applicationId: offers[0].applicationId,
    proposalId: offers[0].id,
    employment: "employed",
    idDocumentNumber: "SIMULATED-DEMO1234",
    acceptedTerms: true,
  });
  if (stage === 4) return;
  await post(api, "/api/transfers/express", {
    memberId: "usr_01598",
    roomId: notice.matches.find(
      (m: { availableFrom: string }) => m.availableFrom <= "2027-01-10",
    ).roomId,
  });
}
export async function sourceFingerprint() {
  const tables = [
    "cities",
    "houses",
    "rooms",
    "members",
    "leases",
    "applications",
    "tickets",
    "clubs",
    "club_members",
    "events",
    "event_attendees",
  ];
  const hashes: Record<string, string> = {};
  for (const table of tables) {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM \`${table}\` WHERE id NOT LIKE '%demo%' ORDER BY id`,
    );
    hashes[table] = createHash("sha256")
      .update(
        JSON.stringify(rows, (_k, v) =>
          typeof v === "bigint" ? v.toString() : v,
        ),
      )
      .digest("hex");
  }
  return hashes;
}
export async function assertWorkflowCleared() {
  for (const table of [
    "room_cascades",
    "room_priority_claims",
    "exit_notices",
    "room_proposals",
    "transfer_requests",
    "notifications",
    "demo_baseline_patches",
  ]) {
    expect(
      await prisma.$queryRawUnsafe(`SELECT COUNT(*) AS n FROM \`${table}\``),
    ).toEqual([{ n: 0n }]);
  }
  expect(await prisma.applicantPreference.count()).toBe(3);
  expect(await prisma.memberWriteup.count()).toBe(2);
  expect(
    await prisma.lease.count({ where: { id: { startsWith: "les_demo_" } } }),
  ).toBe(1);
  expect(
    await prisma.member.count({ where: { id: { startsWith: "usr_demo_" } } }),
  ).toBe(0);
  expect(
    await prisma.application.count({
      where: { id: { startsWith: "app_demo_" } },
    }),
  ).toBe(0);
}
