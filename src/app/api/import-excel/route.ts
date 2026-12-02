import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { parseProjectsFromExcelBuffer } from "@/lib/excel-parser";
import { generateNextProjectCode } from "@/lib/project-code";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN" && user.role !== "SPECIFIER") {
    return NextResponse.json(
      { error: "เฉพาะ Admin หรือทีมวางสเปคเท่านั้นที่นำเข้า Excel ได้" },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const previewOnly = searchParams.get("preview") === "1";

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือกไฟล์ Excel (.xlsx)" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const parsed = await parseProjectsFromExcelBuffer(arrayBuffer);

    if (parsed.length === 0) {
      return NextResponse.json(
        { error: "ไม่พบข้อมูลโครงการในไฟล์ Excel นี้" },
        { status: 400 }
      );
    }

    const existingProjects = await prisma.project.findMany({
      select: { projectName: true },
    });
    const existingSet = new Set(
      existingProjects.map((p) => p.projectName.trim().toLowerCase())
    );

    if (previewOnly) {
      const preview = parsed.map((rec) => ({
        ...rec,
        isDuplicateName: existingSet.has(rec.projectName.trim().toLowerCase()),
      }));
      return NextResponse.json({
        totalParsed: parsed.length,
        newCount: preview.filter((p) => !p.isDuplicateName).length,
        duplicateCount: preview.filter((p) => p.isDuplicateName).length,
        preview,
      });
    }

    let inserted = 0;
    let skipped = 0;

    for (const rec of parsed) {
      const key = rec.projectName.trim().toLowerCase();
      if (existingSet.has(key)) {
        skipped++;
        continue;
      }

      const projectCode = await generateNextProjectCode(rec.reportedDate);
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
          createdById: user.id,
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
              uploadedById: user.id,
            })),
          },
          activities: {
            create: {
              action: "IMPORTED",
              message: `นำเข้าจากไฟล์ ${file.name} (แถวที่ ${rec.sourceRow})`,
              authorName: user.displayName,
              userId: user.id,
            },
          },
        },
      });
      existingSet.add(key);
      inserted++;
    }

    return NextResponse.json({
      inserted,
      skipped,
      totalParsed: parsed.length,
    });
  } catch (err) {
    console.error("Import Excel error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถอ่านไฟล์ Excel ได้ กรุณาตรวจสอบว่าเป็นไฟล์ .xlsx ที่ถูกต้อง" },
      { status: 500 }
    );
  }
}
