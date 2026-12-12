import { NextResponse } from "next/server";

import { HERO_PERSONAS } from "@/lib/hero-personas";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const activeLeases = await prisma.lease.findMany({
      where: { status: "active", memberId: { not: null } },
      select: { memberId: true },
      distinct: ["memberId"],
      take: 200,
    });
    const activeMemberIds = activeLeases.flatMap(({ memberId }) => (memberId ? [memberId] : []));

    const [members, applicants] = await Promise.all([
      activeMemberIds.length
        ? prisma.member.findMany({
            where: { id: { in: activeMemberIds } },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
            take: 100,
            select: { id: true, firstName: true, lastName: true, email: true, interests: true },
          })
        : [],
      prisma.application.findMany({
        where: { status: { in: ["pending", "nurture", "call", "sent", "booked", "proposed"] } },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, memberId: true, cityId: true, status: true },
      }),
    ]);

    return NextResponse.json({
      personas: HERO_PERSONAS,
      searchable: { members, applicants },
    });
  } catch (error) {
    console.error("Persona directory query failed", error);
    return NextResponse.json(
      { error: "Persona directory is unavailable.", personas: HERO_PERSONAS },
      { status: 503 },
    );
  }
}
