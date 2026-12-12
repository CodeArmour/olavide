import { NextResponse } from "next/server";

import { queryOpsOverview } from "@/lib/ops-queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await queryOpsOverview());
  } catch (error) {
    console.error("Operations overview query failed", error);
    return NextResponse.json({ error: "Operations overview is unavailable." }, { status: 503 });
  }
}
