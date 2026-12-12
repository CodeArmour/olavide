import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  getNoticeContext,
  NoticeError,
  submitNotice,
} from "../../../lib/notices";
export const dynamic = "force-dynamic";
// Cover initial reads/geocoding, connection acquisition and the notice commit.
export const maxDuration = 60;
export async function GET(request: Request) {
  const memberId = new URL(request.url).searchParams.get("memberId");
  if (!memberId || memberId.length > 16)
    return NextResponse.json({ error: "Choose a member." }, { status: 400 });
  try {
    return NextResponse.json(await getNoticeContext(memberId));
  } catch {
    return NextResponse.json(
      {
        error: "Notice details are unavailable. Check the database and retry.",
      },
      { status: 503 },
    );
  }
}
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
  try {
    return NextResponse.json(await submitNotice(payload), { status: 201 });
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
    if (error instanceof NoticeError)
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.code === "NOTICE_EXISTS" ? 409 : 400 },
      );
    console.error("Notice failed", error);
    return NextResponse.json(
      { error: "Notice was not saved. Check the database and retry." },
      { status: 503 },
    );
  }
}
