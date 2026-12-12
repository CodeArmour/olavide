import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { claimHouseDibs, TransferError } from "../../../../lib/transfers";
const schema = z.object({
  memberId: z.string().min(1).max(16),
  roomId: z.string().min(1).max(16),
});
export async function POST(request: Request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: "Choose a member and a room." },
      { status: 400 },
    );
  try {
    return NextResponse.json(
      await claimHouseDibs(parsed.data.memberId, parsed.data.roomId),
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof TransferError)
      return NextResponse.json(
        { error: error.message, code: error.code },
        {
          status:
            error.code === "SAME_HOUSE_REQUIRED"
              ? 403
              : error.code === "REVIEW_REQUIRED"
                ? 422
                : 409,
        },
      );
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    )
      return NextResponse.json(
        {
          error:
            "Another claim is being processed. Refresh before trying again.",
        },
        { status: 409 },
      );
    console.error("House Dibs failed", error);
    return NextResponse.json(
      {
        error: "Transfer is unavailable. Refresh to check the current status.",
      },
      { status: 503 },
    );
  }
}
