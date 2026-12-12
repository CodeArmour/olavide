import { NextResponse } from "next/server";
import {
  listNotifications,
  notificationMemberSchema,
} from "../../../lib/notifications";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const parsed = notificationMemberSchema.safeParse({
    memberId: new URL(request.url).searchParams.get("memberId"),
  });
  if (!parsed.success)
    return NextResponse.json(
      { error: "Choose a member persona to open its inbox." },
      { status: 400 },
    );
  try {
    return NextResponse.json(await listNotifications(parsed.data.memberId));
  } catch {
    return NextResponse.json(
      { error: "Notifications are unavailable. Try again." },
      { status: 503 },
    );
  }
}
