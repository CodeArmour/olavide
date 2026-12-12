import { NextResponse } from "next/server";

import { BlueprintError, queryHouseBlueprint } from "../../../../../lib/blueprint";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ houseId: string }> },
) {
  const { houseId } = await params;
  const memberId = new URL(request.url).searchParams.get("memberId") || undefined;

  try {
    return NextResponse.json(await queryHouseBlueprint(houseId, memberId));
  } catch (error) {
    if (error instanceof BlueprintError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.code === "HOUSE_NOT_FOUND" ? 404 : 400 });
    }

    console.error("House blueprint query failed", error);
    return NextResponse.json({ error: "House blueprint is unavailable." }, { status: 503 });
  }
}
