import { NextResponse } from "next/server";
import { getMemberDashboard } from "../../../../../lib/transfers";
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ memberId: string }> },
) {
  const { memberId } = await params;
  if (!memberId || memberId.length > 16)
    return NextResponse.json({ error: "Invalid member." }, { status: 400 });
  try {
    return NextResponse.json(await getMemberDashboard(memberId));
  } catch {
    return NextResponse.json(
      { error: "Member dashboard is unavailable." },
      { status: 503 },
    );
  }
}
