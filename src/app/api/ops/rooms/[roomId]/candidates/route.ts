import { NextResponse } from "next/server";
import { z } from "zod";
import { getRoomCandidates } from "../../../../../../lib/room-candidates";

export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  context: { params: Promise<{ roomId: string }> },
) {
  const result = z
    .string()
    .trim()
    .min(1)
    .max(16)
    .safeParse((await context.params).roomId);
  if (!result.success)
    return NextResponse.json({ error: "Invalid room ID." }, { status: 400 });
  try {
    const data = await getRoomCandidates(result.data);
    return data
      ? NextResponse.json(data)
      : NextResponse.json({ error: "Room not found." }, { status: 404 });
  } catch (error) {
    console.error("Candidate query failed", error);
    return NextResponse.json(
      { error: "Candidate data is unavailable. Try again." },
      { status: 503 },
    );
  }
}
