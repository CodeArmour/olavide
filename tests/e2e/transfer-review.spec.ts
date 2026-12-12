import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { POST as express } from "../../src/app/api/transfers/express/route";
import { GET as reviews } from "../../src/app/api/ops/reviews/route";
import { POST as decide } from "../../src/app/api/ops/reviews/[requestId]/decision/route";
import { resetDemo } from "../../src/lib/demo-reset";
import { getMarketRooms } from "../../src/lib/market";
const post = (body: unknown) =>
  new Request("http://localhost/api/transfers/express", {
    method: "POST",
    body: JSON.stringify(body),
  });
describe("transfer review HTTP contract", () => {
  beforeEach(() => resetDemo());
  afterEach(() => resetDemo());
  it("returns 202 for conduct and scheduled calls, shows queue context and persists employee decisions", async () => {
    const target = (await getMarketRooms()).rooms.find(
      (r) => r.houseId !== "hse_001",
    )!;
    const response = await express(
      post({ memberId: "usr_00003", roomId: target.roomId }),
    );
    expect(response.status).toBe(202);
    const { request } = await response.json();
    const queue = await (await reviews()).json();
    expect(
      queue.requests.find((r: { id: string }) => r.id === request.id),
    ).toMatchObject({
      status: "pending_review",
      writeups: [
        expect.objectContaining({
          resolved: false,
          summary: expect.any(String),
        }),
      ],
    });
    const context = { params: Promise.resolve({ requestId: request.id }) };
    expect(
      (
        await decide(
          post({
            decision: "reject",
            reviewNotes: "Please speak with your house team.",
          }),
          context,
        )
      ).status,
    ).toBe(200);
    expect((await decide(post({ decision: "approve" }), context)).status).toBe(
      409,
    );
    const call = await express(
      post({
        memberId: "usr_00010",
        roomId: target.roomId,
        preferredCallSlot: new Date(Date.now() + 86400000).toISOString(),
      }),
    );
    expect(call.status).toBe(202);
    expect((await call.json()).request.status).toBe("call_scheduled");
  });
  it("rejects malformed JSON, unknown decisions, invalid slots and missing requests", async () => {
    expect(
      (
        await express(
          new Request("http://localhost/api/transfers/express", {
            method: "POST",
            body: "{",
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await express(
          post({
            memberId: "usr_00010",
            roomId: "rom_0001",
            preferredCallSlot: "tomorrow",
          }),
        )
      ).status,
    ).toBe(400);
    const context = {
      params: Promise.resolve({ requestId: "review_demo_missing" }),
    };
    expect((await decide(post({ decision: "skip" }), context)).status).toBe(
      400,
    );
    expect((await decide(post({ decision: "approve" }), context)).status).toBe(
      404,
    );
  });
});
