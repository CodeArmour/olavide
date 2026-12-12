import { describe, it, expect } from "vitest";
import { POST } from "../../src/app/api/transfers/express/route";
describe("express transfer boundary", () => {
  it("rejects malformed transfer requests before any mutation", async () => {
    const response = await POST(
      new Request("http://localhost/api/transfers/express", {
        method: "POST",
        body: JSON.stringify({ memberId: "", roomId: 42 }),
      }),
    );
    expect(response.status).toBe(400);
  });
});
