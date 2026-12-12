import { NextResponse } from "next/server";
import {
  markNotificationRead,
  notificationMemberSchema,
} from "../../../../../lib/notifications";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = notificationMemberSchema.safeParse(payload);
  const { id } = await params;
  if (!parsed.success || !id || id.length > 32)
    return NextResponse.json(
      { error: "A valid notification and member are required." },
      { status: 400 },
    );
  try {
    if (!(await markNotificationRead(id, parsed.data.memberId)))
      return NextResponse.json(
        { error: "Notification not found for this member." },
        { status: 404 },
      );
    return NextResponse.json({ read: true });
  } catch {
    return NextResponse.json(
      { error: "Could not mark this notification read. Try again." },
      { status: 503 },
    );
  }
}
