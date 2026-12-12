import { NextResponse } from "next/server";
import { geocodeSchema } from "../../../lib/validation";
import { geocodeWorkplace } from "../../../lib/geocode";
export async function POST(request: Request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 },
    );
  }
  const parsed = geocodeSchema.safeParse(payload);
  if (!parsed.success)
    return NextResponse.json(
      { error: "Enter an address and supported city." },
      { status: 400 },
    );
  return NextResponse.json(
    await geocodeWorkplace(parsed.data.address, parsed.data.cityId),
  );
}
