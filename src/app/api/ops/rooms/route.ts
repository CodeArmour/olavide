import { NextResponse } from "next/server";

import { queryOpsRooms, type VacancyFilters, type VacancyStage } from "@/lib/ops-queries";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const supportedStages = new Set(["house_dibs", "live_market", "attributed", "empty_now", "expiring"]);

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const stageParam = searchParams.get("stage") ?? undefined;
  const filters: VacancyFilters = {
    cityId: searchParams.get("cityId") || undefined,
    houseId: searchParams.get("houseId") || undefined,
    stage: stageParam && supportedStages.has(stageParam) ? (stageParam as VacancyStage) : undefined,
    search: searchParams.get("search") || undefined,
  };

  try {
    const [rooms, cities, houses] = await Promise.all([
      queryOpsRooms(prisma, filters),
      prisma.city.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
      prisma.house.findMany({ orderBy: { name: "asc" }, select: { id: true, cityId: true, name: true } }),
    ]);

    return NextResponse.json({ rooms, options: { cities, houses } });
  } catch (error) {
    console.error("Operations room query failed", error);
    return NextResponse.json({ error: "Vacancy data is unavailable." }, { status: 503 });
  }
}
