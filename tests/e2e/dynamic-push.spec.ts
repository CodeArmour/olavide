import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetDemo } from "../../src/lib/demo-reset";
import { prisma } from "../../src/lib/prisma";
import { GET } from "../../src/app/api/notifications/route";
import { PATCH } from "../../src/app/api/notifications/[id]/read/route";

describe("notification inbox API acceptance", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());
  it("scopes the inbox and persists reading only for its recipient", async () => {
    await prisma.notification.create({
      data: {
        id: "notif_demo_inbox",
        memberId: "usr_02196",
        type: "dynamic_room_push",
        title: "Room 18 is newly freed",
        body: "View your pool.",
        roomId: "rom_0473",
      },
    });
    const inbox = await GET(
      new Request("http://localhost/api/notifications?memberId=usr_02196"),
    );
    expect(await inbox.json()).toMatchObject({
      unreadCount: 1,
      notifications: [{ id: "notif_demo_inbox", read: false }],
    });
    const request = (memberId: string) =>
      new Request("http://localhost/api/notifications/notif_demo_inbox/read", {
        method: "PATCH",
        body: JSON.stringify({ memberId }),
      });
    const params = { params: Promise.resolve({ id: "notif_demo_inbox" }) };
    expect((await PATCH(request("usr_01553"), params)).status).toBe(404);
    expect((await PATCH(request("usr_02196"), params)).status).toBe(200);
    const refreshed = await GET(
      new Request("http://localhost/api/notifications?memberId=usr_02196"),
    );
    expect(await refreshed.json()).toMatchObject({
      unreadCount: 0,
      notifications: [{ read: true }],
    });
    expect(
      (
        await PATCH(
          new Request("http://localhost", { method: "PATCH", body: "{}" }),
          params,
        )
      ).status,
    ).toBe(400);
  });
});
