import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { PROJECT_STATUSES } from "@/lib/constants";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [projects, recentActivities] = await Promise.all([
    prisma.project.findMany({
      include: {
        specItems: true,
        _count: { select: { attachments: true } },
      },
      orderBy: { reportedDate: "desc" },
    }),
    prisma.activityLog.findMany({
      take: 12,
      orderBy: { createdAt: "desc" },
      include: {
        project: { select: { id: true, projectCode: true, projectName: true } },
      },
    }),
  ]);

  const totalProjects = projects.length;
  const wonCount = projects.filter((p) => p.status === "WON").length;
  const lostCount = projects.filter((p) => p.status === "LOST").length;
  const quotingCount = projects.filter((p) => p.status === "QUOTING").length;
  const specInCount = projects.filter((p) => p.status === "SPEC_IN" || p.status === "BIDDING").length;
  const closedTotal = wonCount + lostCount;
  const winRate = closedTotal > 0 ? Math.round((wonCount / closedTotal) * 100) : 0;

  let totalSqm = 0;
  let totalSheets = 0;
  let totalSpecItems = 0;

  const specifierMap = new Map<
    string,
    { name: string; total: number; won: number; quoting: number; sqm: number }
  >();
  const modelMap = new Map<string, { model: string; count: number; sqm: number }>();
  const architectMap = new Map<string, { name: string; count: number; won: number }>();

  for (const p of projects) {
    let projSqm = 0;
    for (const item of p.specItems) {
      totalSpecItems++;
      if (item.quantity && item.quantity > 0) {
        if (item.unit === "ตร.ม.") {
          totalSqm += item.quantity;
          projSqm += item.quantity;
        } else if (item.unit === "แผ่น") {
          totalSheets += item.quantity;
        }
      }

      // Normalize model code for chart grouping (e.g., XS-43, FM-1900, G-5s)
      const codeMatch = item.modelName.match(/(XS-?\d+|FM-?\d+|G-?\d+s?|ลวดตาข่าย)/i);
      const modelKey = codeMatch
        ? codeMatch[1].toUpperCase().replace(/^XS(\d)/, "XS-$1").replace(/^FM(\d)/, "FM-$1").replace(/^G(\d)/, "G-$1")
        : item.modelName.slice(0, 20);

      const mEntry = modelMap.get(modelKey) ?? { model: modelKey, count: 0, sqm: 0 };
      mEntry.count += 1;
      if (item.quantity && item.unit === "ตร.ม.") mEntry.sqm += item.quantity;
      modelMap.set(modelKey, mEntry);
    }

    // Specifier credit leaderboard (co-specifiers each receive credit count)
    const specList = p.specifierNames
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && s !== "ไม่ระบุ");

    for (const name of specList) {
      const sEntry = specifierMap.get(name) ?? {
        name,
        total: 0,
        won: 0,
        quoting: 0,
        sqm: 0,
      };
      sEntry.total += 1;
      if (p.status === "WON") sEntry.won += 1;
      if (p.status === "QUOTING") sEntry.quoting += 1;
      sEntry.sqm += projSqm;
      specifierMap.set(name, sEntry);
    }

    if (p.architectCompany) {
      const archName = p.architectCompany.trim();
      const aEntry = architectMap.get(archName) ?? {
        name: archName,
        count: 0,
        won: 0,
      };
      aEntry.count += 1;
      if (p.status === "WON") aEntry.won += 1;
      architectMap.set(archName, aEntry);
    }
  }

  const statusBreakdown = PROJECT_STATUSES.map((s) => ({
    status: s.value,
    label: s.label,
    shortLabel: s.shortLabel,
    count: projects.filter((p) => p.status === s.value).length,
  }));

  const specifierLeaderboard = Array.from(specifierMap.values()).sort(
    (a, b) => b.total - a.total || b.won - a.won
  );

  const topModels = Array.from(modelMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const topArchitects = Array.from(architectMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return NextResponse.json({
    kpis: {
      totalProjects,
      specInCount,
      quotingCount,
      wonCount,
      lostCount,
      winRate,
      totalSqm: Math.round(totalSqm),
      totalSheets: Math.round(totalSheets),
      totalSpecItems,
    },
    statusBreakdown,
    specifierLeaderboard,
    topModels,
    topArchitects,
    recentProjects: projects.slice(0, 6),
    recentActivities,
  });
}
