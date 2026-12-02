import { prisma } from "./prisma";
import { normalizeTextForSearch } from "./constants";

export async function generateNextProjectCode(reportedDate: Date): Promise<string> {
  const yearBE = reportedDate.getFullYear() + 543;
  const prefix = `SP-${yearBE}-`;

  const existing = await prisma.project.findMany({
    where: { projectCode: { startsWith: prefix } },
    select: { projectCode: true },
  });

  let maxNum = 0;
  for (const row of existing) {
    const numStr = row.projectCode.replace(prefix, "");
    const n = parseInt(numStr, 10);
    if (!Number.isNaN(n) && n > maxNum) maxNum = n;
  }

  return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
}

export interface DuplicateMatch {
  id: string;
  projectCode: string;
  projectName: string;
  specifierNames: string;
  quoterName: string | null;
  architectCompany: string | null;
  siteLocation: string | null;
  status: string;
  reportedDate: Date;
  models: string[];
  specPrices: string[];
  score: number;
  matchReasons: string[];
}

export async function findPotentialDuplicates(params: {
  projectName?: string;
  architectCompany?: string;
  siteLocation?: string;
  ownerName?: string;
  excludeId?: string;
}): Promise<DuplicateMatch[]> {
  const nameNorm = normalizeTextForSearch(params.projectName || "");
  const archNorm = normalizeTextForSearch(params.architectCompany || "");
  const locNorm = normalizeTextForSearch(params.siteLocation || "");
  const ownerNorm = normalizeTextForSearch(params.ownerName || "");

  if (!nameNorm && !archNorm && !locNorm && !ownerNorm) {
    return [];
  }

  const allProjects = await prisma.project.findMany({
    where: params.excludeId ? { id: { not: params.excludeId } } : undefined,
    include: {
      specItems: {
        select: { modelName: true, specPriceText: true, specPrice: true },
        orderBy: { sortOrder: "asc" },
      },
    },
    orderBy: { reportedDate: "desc" },
  });

  const nameTokens = nameNorm.split(" ").filter((t) => t.length >= 2);
  const locTokens = locNorm.split(" ").filter((t) => t.length >= 2);
  const ownerTokens = ownerNorm.split(" ").filter((t) => t.length >= 2);

  const matches: DuplicateMatch[] = [];

  for (const p of allProjects) {
    let score = 0;
    const matchReasons: string[] = [];

    const pNameNorm = normalizeTextForSearch(p.projectName);
    const pArchNorm = normalizeTextForSearch(p.architectCompany || "");
    const pLocNorm = normalizeTextForSearch(p.siteLocation || "");
    const pOwnerNorm = normalizeTextForSearch(p.ownerName || "");
    const pFullText = `${pNameNorm} ${pLocNorm} ${pOwnerNorm} ${normalizeTextForSearch(p.projectDescription || "")}`;

    if (nameNorm && pNameNorm) {
      if (pNameNorm === nameNorm) {
        score += 100;
        matchReasons.push("ชื่อโครงการตรงกัน");
      } else if (
        nameNorm.length >= 3 &&
        (pNameNorm.includes(nameNorm) || nameNorm.includes(pNameNorm))
      ) {
        score += 70;
        matchReasons.push("ชื่อโครงการคล้ายกันมาก");
      } else if (nameTokens.length > 0) {
        const hitTokens = nameTokens.filter((t) => pFullText.includes(t));
        const ratio = hitTokens.length / nameTokens.length;
        if (hitTokens.length >= 2 || (hitTokens.length === 1 && hitTokens[0].length >= 4)) {
          score += Math.round(ratio * 55);
          matchReasons.push(`คำสำคัญตรงกัน (${hitTokens.join(", ")})`);
        }
      }
    }

    if (archNorm && archNorm.length >= 3 && pArchNorm) {
      if (pArchNorm.includes(archNorm) || archNorm.includes(pArchNorm)) {
        score += 25;
        matchReasons.push("บริษัทออกแบบเดียวกัน");
      }
    }

    if (locTokens.length > 0 && pLocNorm) {
      const hitLoc = locTokens.filter((t) => pLocNorm.includes(t) || pNameNorm.includes(t));
      if (hitLoc.length > 0) {
        score += 20;
        matchReasons.push("สถานที่ใกล้เคียงกัน");
      }
    }

    if (ownerTokens.length > 0 && (pOwnerNorm || pNameNorm)) {
      const hitOwner = ownerTokens.filter(
        (t) => pOwnerNorm.includes(t) || pNameNorm.includes(t)
      );
      if (hitOwner.length > 0) {
        score += 30;
        matchReasons.push("เจ้าของโครงการเดียวกัน");
      }
    }

    if (score >= 30) {
      matches.push({
        id: p.id,
        projectCode: p.projectCode,
        projectName: p.projectName,
        specifierNames: p.specifierNames,
        quoterName: p.quoterName,
        architectCompany: p.architectCompany,
        siteLocation: p.siteLocation,
        status: p.status,
        reportedDate: p.reportedDate,
        models: p.specItems.map((i) => i.modelName),
        specPrices: p.specItems
          .map((i) => i.specPriceText || (i.specPrice ? String(i.specPrice) : ""))
          .filter(Boolean),
        score,
        matchReasons,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 6);
}
