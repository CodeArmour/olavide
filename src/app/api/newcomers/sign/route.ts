import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { signAsNewcomer, TransferError } from "../../../../lib/transfers";

export async function POST(request: Request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  try {
    return NextResponse.json(await signAsNewcomer(payload), { status: 201 });
  } catch (error) {
    if (error instanceof ZodError)
      return NextResponse.json(
        {
          error: error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join(" "),
          issues: error.issues,
        },
        { status: 400 },
      );
    if (error instanceof TransferError)
      return NextResponse.json(
        { error: error.message, code: error.code },
        {
          status:
            error.code === "ROOM_TAKEN"
              ? 409
              : error.code === "NOT_FOUND"
                ? 404
                : 400,
        },
      );
    console.error("Newcomer signing failed", error);
    return NextResponse.json(
      {
        error: "Signing could not complete. Refresh your pool before retrying.",
      },
      { status: 503 },
    );
  }
}
