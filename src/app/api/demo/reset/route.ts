import { NextResponse } from "next/server";

import { resetDemo } from "@/lib/demo-reset";

export async function POST() {
  try {
    const result = await resetDemo();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("Demo reset failed", error);
    return NextResponse.json(
      { ok: false, error: "Demo reset failed" },
      { status: 500 },
    );
  }
}
