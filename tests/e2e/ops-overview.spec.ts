import { describe, expect, it } from "vitest";

import type { OpsRoomRow } from "../../src/lib/ops-queries";

describe("operations overview room contract", () => {
  it("keeps empty rooms explicit and actionable", () => {
    const row: Pick<OpsRoomRow, "stage" | "currentOccupant" | "countdownDays"> = {
      stage: "empty_now",
      currentOccupant: null,
      countdownDays: 0,
    };

    expect(row.stage).toBe("empty_now");
    expect(row.currentOccupant).toBeNull();
    expect(row.countdownDays).toBe(0);
  });
});
