import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import {
  decideTransferRequest,
  TransferError,
} from "../../../../../../lib/transfers";
export async function POST(
  request: Request,
  context: { params: Promise<{ requestId: string }> },
) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const { requestId } = await context.params;
  if (!requestId || requestId.length > 32)
    return NextResponse.json({ error: "Invalid request ID." }, { status: 400 });
  try {
    return NextResponse.json(await decideTransferRequest(requestId, body));
  } catch (error) {
    if (error instanceof ZodError)
      return NextResponse.json(
        {
          error:
            "Choose approve or reject and keep notes under 2000 characters.",
        },
        { status: 400 },
      );
    if (error instanceof TransferError)
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.code === "NOT_FOUND" ? 404 : 409 },
      );
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    )
      return NextResponse.json(
        { error: "Another decision is being processed. Refresh and retry." },
        { status: 409 },
      );
    console.error("Review decision failed", error);
    return NextResponse.json(
      { error: "Unable to complete the decision. Refresh and retry." },
      { status: 503 },
    );
  }
}
