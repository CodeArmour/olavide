import { NextResponse } from "next/server";
import { getMarketRooms } from "../../../../lib/market";
import { cityIdSchema } from "../../../../lib/validation";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const cityId = new URL(request.url).searchParams.get("cityId") || undefined;
  if (cityId && !cityIdSchema.safeParse(cityId).success)
    return NextResponse.json(
      { error: "Choose a valid city." },
      { status: 400 },
    );
  try {
    return NextResponse.json(await getMarketRooms(cityId));
  } catch {
    return NextResponse.json(
      {
        error:
          "The Live Market is unavailable. Check the database connection and retry.",
      },
      { status: 503 },
    );
  }
}
