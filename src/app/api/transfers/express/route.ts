import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { expressTransfer, TransferError } from "../../../../lib/transfers";
export async function POST(request: Request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  try {
    const result = await expressTransfer(body);
    return NextResponse.json(result, { status: result.request ? 202 : 201 });
  } catch (error) {
    if (error instanceof ZodError)
      return NextResponse.json(
        { error: "Choose a member, room and valid call time." },
        { status: 400 },
      );
    if (error instanceof TransferError)
      return NextResponse.json(
        { error: error.message, code: error.code },
        {
          status:
            error.code === "SAME_HOUSE_REQUIRED"
              ? 403
              : error.code === "NOT_FOUND"
                ? 404
                : error.code === "CALL_SLOT_REQUIRED"
                  ? 400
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
            "Another signer is being processed. Refresh before trying again.",
        },
        { status: 409 },
      );
    console.error("Transfer failed", error);
    return NextResponse.json(
      {
        error: "Transfer is unavailable. Refresh to check the current status.",
      },
      { status: 503 },
    );
  }
}
