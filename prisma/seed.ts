import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { parseProjectsFromExcelBuffer } from "../src/lib/excel-parser";

const prisma = new PrismaClient();

const DEFAULT_USERS = [
  { username: "admin", displayName: "ผู้ดูแลระบบ (Admin)", role: "ADMIN", pass: "admin1234" },
  { username: "keng", displayName: "คุณเก่ง", role: "SPECIFIER", pass: "123456" },
  { username: "bank", displayName: "คุณแบงค์", role: "SPECIFIER", pass: "123456" },
  { username: "wi", displayName: "คุณวิ", role: "SPECIFIER", pass: "123456" },
  { username: "oh", displayName: "คุณโอ๋", role: "SPECIFIER", pass: "123456" },
  { username: "tarn", displayName: "คุณตาล", role: "SPECIFIER", pass: "123456" },
  { username: "poo", displayName: "คุณปู", role: "SPECIFIER", pass: "123456" },
  { username: "yu", displayName: "คุณยุ", role: "SPECIFIER", pass: "123456" },
  { username: "tay", displayName: "คุณต่าย", role: "SPECIFIER", pass: "123456" },
  { username: "nam", displayName: "คุณน้ำ", role: "SPECIFIER", pass: "123456" },
];

async function main() {
  console.log("Seeding default users...");
  const userMap = new Map<string, string>();

  for (const u of DEFAULT_USERS) {
    const passwordHash = await bcrypt.hash(u.pass, 10);
    const created = await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: {
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        passwordHash,
      },
    });
    userMap.set(u.displayName, created.id);
  }

  const adminId = userMap.get("ผู้ดูแลระบบ (Admin)") ?? null;
  const existingCount = await prisma.project.count();

  if (existingCount > 0) {
    console.log(`Database already has ${existingCount} projects. Skipping initial Excel import.`);
    return;
  }

  const excelRelPath = process.env.EXCEL_SOURCE_PATH || "../รายชื่อโครงการ.xlsx";
  const excelPath = path.resolve(process.cwd(), excelRelPath);

  if (!fs.existsSync(excelPath)) {
    console.log(`Excel file not found at ${excelPath}. Skipping import.`);
    return;
  }

  console.log(`Importing projects from ${excelPath}...`);
  const buffer = fs.readFileSync(excelPath);
  const parsed = await parseProjectsFromExcelBuffer(buffer);
  console.log(`Parsed ${parsed.length} projects from Excel.`);

  const yearCounters = new Map<number, number>();

  for (const rec of parsed) {
    const yearBE = rec.reportedDate.getFullYear() + 543;
    const seq = (yearCounters.get(yearBE) ?? 0) + 1;
    yearCounters.set(yearBE, seq);
    const projectCode = `SP-${yearBE}-${String(seq).padStart(3, "0")}`;

    const firstSpec = rec.specifierNames.split(",")[0]?.trim();
    const creatorId = (firstSpec && userMap.get(firstSpec)) || adminId;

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
        createdById: creatorId,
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
            uploadedById: creatorId,
          })),
        },
        activities: {
          create: {
            action: "IMPORTED",
            message: `นำเข้าข้อมูลจากไฟล์ รายชื่อโครงการ.xlsx (แถวที่ ${rec.sourceRow})`,
            authorName: "ระบบนำเข้าอัตโนมัติ",
            userId: adminId,
          },
        },
      },
    });
  }

  console.log(`Successfully imported ${parsed.length} projects!`);
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
