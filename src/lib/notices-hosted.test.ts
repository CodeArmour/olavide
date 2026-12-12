import { PrismaClient } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { notifyHouseDibs } from "./cascade";
import { resetDemo } from "./demo-reset";
import { env } from "./env";
import { submitNotice } from "./notices";
import { prisma } from "./prisma";

const notice = {
  memberId: "usr_01598",
  leaseId: "les_01598",
  moveoutDate: "2027-01-10",
  reason: "moving_city" as const,
  targetCityId: "cty_par" as const,
};

describe("hosted notice persistence", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());

  it("commits Ines's notice when proposal persistence exceeds fifteen seconds", async () => {
    let delayed = false;
    const client = new PrismaClient({
      datasources: { db: { url: env.DATABASE_URL } },
    }).$extends({
      query: {
        roomProposal: {
          async create({ args, query }) {
            if (!delayed) {
              delayed = true;
              await new Promise((resolve) => setTimeout(resolve, 16000));
            }
            return query(args);
          },
        },
      },
    });
    try {
      // Only add latency at the real write that failed in Vercel. Prisma's
      // extended-client type omits unrelated base-client lifecycle methods.
      const result = await submitNotice(
        notice,
        client as unknown as typeof prisma,
      );
      expect(result.matches).toHaveLength(3);
      expect(
        await prisma.exitNotice.count({ where: { leaseId: notice.leaseId } }),
      ).toBe(1);
      expect(
        await prisma.roomCascade.count({ where: { sourceLeaseId: notice.leaseId } }),
      ).toBe(1);
      expect(
        await prisma.roomProposal.count({
          where: { memberId: notice.memberId, source: "exit_retention" },
        }),
      ).toBe(3);
      const lease = await prisma.lease.findUniqueOrThrow({
        where: { id: notice.leaseId },
      });
      expect(lease.moveoutDate?.toISOString()).toBe("2027-01-10T00:00:00.000Z");
    } finally {
      await client.$disconnect();
    }
  }, 40000);

  it("notifies every eligible housemate once when a broadcast is repeated or partly persisted", async () => {
    const { cascade } = await submitNotice({ ...notice, reason: "other" });
    const before = await prisma.notification.findMany({
      where: { cascadeId: cascade.id },
    });
    expect(before.length).toBeGreaterThan(1);
    expect(before.every(
      (n) => n.type === "house_dibs_open" && n.memberId !== notice.memberId,
    )).toBe(true);
    const missing = before[0];
    await prisma.notification.delete({ where: { id: missing.id } });
    for (let attempt = 0; attempt < 2; attempt++) {
      await prisma.$transaction((tx) =>
        notifyHouseDibs(tx, cascade, notice.memberId),
      );
    }
    const after = await prisma.notification.findMany({
      where: { cascadeId: cascade.id },
    });
    expect(after.map((n) => n.memberId).sort()).toEqual(
      before.map((n) => n.memberId).sort(),
    );
    expect(new Set(after.map((n) => n.memberId)).size).toBe(after.length);
    expect(after.map((n) => n.id)).toEqual(expect.arrayContaining(
      before.filter((n) => n.id !== missing.id).map((n) => n.id),
    ));
  });
});
