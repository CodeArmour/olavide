import { describe, it, expect } from "vitest";
import { POST } from "../../src/app/api/newcomers/profile/route";
describe("newcomer request validation", () => {
  it("returns helpful validation for missing profile fields", async () => {
    const result = await POST(
      new Request("http://localhost/api/newcomers/profile", {
        method: "POST",
        body: JSON.stringify({ budgetMin: 900, budgetMax: 400 }),
      }),
    );
    expect(result.status).toBe(400);
    expect((await result.json()).error).toBeTruthy();
  });
});
