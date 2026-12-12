import { NextResponse } from "next/server";
import { z } from "zod";

import { BlueprintError, cancelPriorityClaim, joinPriorityClaim } from "../../../lib/blueprint";

const priorityClaimPayload = z.object({
  memberId: z.string().trim().min(1),
  roomId: z.string().trim().min(1),
  action: z.enum(["join", "cancel"]).default("join"),
});

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid priority claim payload." }, { status: 400 });
  }

  const parsed = priorityClaimPayload.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid priority claim payload.", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const result = parsed.data.action === "cancel"
      ? await cancelPriorityClaim(parsed.data.memberId, parsed.data.roomId)
      : await joinPriorityClaim(parsed.data.memberId, parsed.data.roomId);
    return NextResponse.json(result, { status: result.action === "joined" ? 201 : 200 });
  } catch (error) {
    if (error instanceof BlueprintError) {
      const status = error.code === "SAME_HOUSE_REQUIRED" ? 403 : error.code === "ROOM_NOT_OCCUPIED" ? 409 : error.code === "CLAIM_NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ error: error.message, code: error.code }, { status });
    }

    console.error("Priority claim mutation failed", error);
    return NextResponse.json({ error: "Priority claim is unavailable." }, { status: 503 });
  }
}
