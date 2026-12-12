import { NextResponse } from "next/server";
import { getNewcomerPool, NewcomerError } from "../../../../../lib/newcomers";
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ memberId: string }> },
) {
  const { memberId } = await params;
  if (!memberId || memberId.length > 16)
    return NextResponse.json({ error: "Invalid applicant." }, { status: 400 });
  try {
    return NextResponse.json(await getNewcomerPool(memberId));
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof NewcomerError
            ? e.message
            : "Pool is unavailable. Check your database connection.",
      },
      { status: e instanceof NewcomerError ? 404 : 503 },
    );
  }
}
