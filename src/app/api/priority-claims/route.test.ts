import { afterEach, describe, expect, it } from "vitest";

import { prisma } from "../../../lib/prisma";
import { POST } from "./route";

const memberId = "usr_01553";
// Keep this API fixture separate from the domain test's Room 35 fixture so Vitest
// can run database-backed files concurrently without deleting each other's claim.
const roomId = "rom_0492";

async function clearClaim() {
  await prisma.roomPriorityClaim.deleteMany({ where: { memberId, roomId } });
}

describe("POST /api/priority-claims", () => {
  afterEach(async () => {
    await clearClaim();
  });

  it("joins, de-duplicates, and cancels a priority claim", async () => {
    const join = await POST(new Request("http://localhost/api/priority-claims", {
      method: "POST",
      body: JSON.stringify({ memberId, roomId, action: "join" }),
      headers: { "content-type": "application/json" },
    }));
    const duplicate = await POST(new Request("http://localhost/api/priority-claims", {
      method: "POST",
      body: JSON.stringify({ memberId, roomId, action: "join" }),
      headers: { "content-type": "application/json" },
    }));
    const cancel = await POST(new Request("http://localhost/api/priority-claims", {
      method: "POST",
      body: JSON.stringify({ memberId, roomId, action: "cancel" }),
      headers: { "content-type": "application/json" },
    }));

    expect(join.status).toBe(201);
    expect(await join.json()).toMatchObject({ action: "joined", position: 1 });
    expect(duplicate.status).toBe(200);
    expect(await duplicate.json()).toMatchObject({ action: "already_watching", position: 1 });
    expect(cancel.status).toBe(200);
    expect(await cancel.json()).toMatchObject({ action: "cancelled", status: "cancelled" });
  });

  it("rejects malformed payloads before touching the database", async () => {
    const response = await POST(new Request("http://localhost/api/priority-claims", {
      method: "POST",
      body: JSON.stringify({ memberId: "", roomId: 35 }),
      headers: { "content-type": "application/json" },
    }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "Invalid priority claim payload." });
  });
});
