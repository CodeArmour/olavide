import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const timestamp = new Date().toISOString();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      app: "ok",
      database: "connected",
      timestamp,
    });
  } catch (error) {
    console.error("Health check database query failed", error);
    return NextResponse.json(
      {
        app: "ok",
        database: "disconnected",
        timestamp,
      },
      { status: 503 },
    );
  }
}
