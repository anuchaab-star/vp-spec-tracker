import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { parseProjectsFromExcelBuffer } from "../src/lib/excel-parser";

const prisma = new PrismaClient();

async function main() {
  const inputPath =
    process.argv[2] ||
    process.env.EXCEL_SOURCE_PATH ||
    "../รายชื่อโครงการ.xlsx";
  const resolved = path.resolve(process.cwd(), inputPath);

  if (!fs.existsSync(resolved)) {
    console.error(`File not found: ${resolved}`);
    process.exit(1);
  }

  const buffer = fs.readFileSync(resolved);
  const parsed = await parseProjectsFromExcelBuffer(buffer);
  console.log(`Found ${parsed.length} projects in ${resolved}`);

  let inserted = 0;
  let skipped = 0;

  for (const rec of parsed) {
    const exists = await prisma.project.findFirst({
      where: { projectName: rec.projectName },
    });
    if (exists) {
      skipped++;
      continue;
    }

    const yearBE = rec.reportedDate.getFullYear() + 543;
    const prefix = `SP-${yearBE}-`;
    const sameYear = await prisma.project.findMany({
      where: { projectCode: { startsWith: prefix } },
      select: { projectCode: true },
    });
    let maxNum = 0;
    for (const s of sameYear) {
      const n = parseInt(s.projectCode.replace(prefix, ""), 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
    const projectCode = `${prefix}${String(maxNum + 1).padStart(3, "0")}`;

    await prisma.project.create({
      data: {
        projectCode,
        reportedDate: rec.reportedDate,
        projectName: rec.projectName,
        projectDescription: rec.projectDescription,
        ownerName: rec.ownerName,
        siteLocation: rec.siteLocation,
        installYear: rec.installYear,
        specifierNames: rec.specifierNames,
        quoterName: rec.quoterName,
        architectCompany: rec.architectCompany,
        architectContact: rec.architectContact,
        contractorInquiry: rec.contractorInquiry,
        contractorWon: rec.contractorWon,
        competitors: rec.competitors,
        status: rec.status,
        notes: rec.notes,
        specItems: {
          create: rec.specItems.map((item, idx) => ({
            modelName: item.modelName,
            application: item.application,
            materialFinish: item.materialFinish,
            thickness: item.thickness,
            quantity: item.quantity,
            unit: item.unit,
            quantityText: item.quantityText,
            specPrice: item.specPrice,
            specPriceText: item.specPriceText,
            notes: item.notes,
            sortOrder: idx,
          })),
        },
        attachments: {
          create: rec.attachments.map((att) => ({
            kind: att.kind,
            title: att.title,
            category: att.category,
            url: att.url,
          })),
        },
        activities: {
          create: {
            action: "IMPORTED",
            message: `นำเข้าจาก Excel (${path.basename(resolved)} แถวที่ ${rec.sourceRow})`,
            authorName: "CLI Importer",
          },
        },
      },
    });
    inserted++;
  }

  console.log(`Done! Inserted: ${inserted}, Skipped (already exists): ${skipped}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
