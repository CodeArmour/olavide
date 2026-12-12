import { NextResponse } from "next/server";
import { getTransferReviews } from "../../../../lib/transfers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ requests: await getTransferReviews() });
  } catch {
    return NextResponse.json(
      { error: "Review queue is unavailable. Please retry." },
      { status: 503 },
    );
  }
}
