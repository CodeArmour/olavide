import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { saveNewcomerProfile, NewcomerError } from "../../../../lib/newcomers";
export async function POST(request: Request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  try {
    return NextResponse.json(await saveNewcomerProfile(payload), {
      status: 201,
    });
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
    if (error instanceof NewcomerError)
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.code === "NOT_FOUND" ? 404 : 409 },
      );
    console.error("Newcomer profile failed", error);
    return NextResponse.json(
      {
        error:
          "Profile could not be completed. Refresh your pool before retrying.",
      },
      { status: 503 },
    );
  }
}
