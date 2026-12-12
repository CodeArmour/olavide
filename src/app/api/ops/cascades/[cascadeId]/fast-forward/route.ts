import { NextResponse } from "next/server";
import { z } from "zod";
import {
  CascadeError,
  promoteToLiveMarket,
} from "../../../../../../lib/cascade";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ cascadeId: string }> },
) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const { cascadeId } = await params;
  if (
    !z.object({}).strict().safeParse(payload).success ||
    !cascadeId ||
    cascadeId.length > 32
  )
    return NextResponse.json(
      { error: "Choose a valid cascade and send an empty JSON object." },
      { status: 400 },
    );
  try {
    return NextResponse.json(
      await promoteToLiveMarket(cascadeId, { force: true }),
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof CascadeError
            ? error.message
            : "Could not open this room. Refresh before retrying.",
      },
      {
        status:
          error instanceof CascadeError
            ? error.code === "NOT_FOUND"
              ? 404
              : 409
            : 503,
      },
    );
  }
}
