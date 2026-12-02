import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { normalizePersonNames } from "@/lib/constants";
import { generateNextProjectCode } from "@/lib/project-code";

const specItemSchema = z.object({
  modelName: z.string().min(1, "กรุณาระบุรุ่นสินค้า"),
  application: z.string().optional().nullable(),
  materialFinish: z.string().optional().nullable(),
  thickness: z.string().optional().nullable(),
  quantity: z.union([z.number(), z.string(), z.null()]).optional(),
  unit: z.string().default("ตร.ม."),
  quantityText: z.string().optional().nullable(),
  specPrice: z.union([z.number(), z.string(), z.null()]).optional(),
  specPriceText: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const driveLinkSchema = z.object({
  title: z.string().min(1),
  url: z.string().url("รูปแบบลิงก์ไม่ถูกต้อง"),
  category: z.string().default("DRIVE_FOLDER"),
});

const createProjectSchema = z.object({
  reportedDate: z.string().optional(),
  projectName: z.string().min(1, "กรุณากรอกชื่อโครงการ"),
  projectDescription: z.string().optional().nullable(),
  ownerName: z.string().optional().nullable(),
  siteLocation: z.string().optional().nullable(),
  installYear: z.string().optional().nullable(),
  specifierNames: z.string().min(1, "กรุณาระบุชื่อผู้วางสเปค"),
  quoterName: z.string().optional().nullable(),
  architectCompany: z.string().optional().nullable(),
  architectContact: z.string().optional().nullable(),
  contractorInquiry: z.string().optional().nullable(),
  contractorWon: z.string().optional().nullable(),
  competitors: z.string().optional().nullable(),
  status: z
    .enum(["SPEC_IN", "BIDDING", "QUOTING", "WON", "LOST", "ON_HOLD"])
    .default("SPEC_IN"),
  estimatedValue: z.union([z.number(), z.string(), z.null()]).optional(),
  notes: z.string().optional().nullable(),
  specItems: z.array(specItemSchema).min(1, "กรุณาเพิ่มรายการรุ่นสินค้าอย่างน้อย 1 รายการ"),
  driveLinks: z.array(driveLinkSchema).optional(),
});

function toNullableFloat(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
  return Number.isNaN(n) ? null : n;
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const status = (searchParams.get("status") || "").trim();
  const specifier = (searchParams.get("specifier") || "").trim();
  const quoter = (searchParams.get("quoter") || "").trim();
  const model = (searchParams.get("model") || "").trim().toLowerCase();
  const year = (searchParams.get("year") || "").trim();
  const sort = (searchParams.get("sort") || "date_desc").trim();
  const sortDir: "asc" | "desc" = sort === "date_asc" ? "asc" : "desc";

  const projects = await prisma.project.findMany({
    where: {
      ...(status && status !== "ALL" ? { status } : {}),
    },
    include: {
      specItems: { orderBy: { sortOrder: "asc" } },
      attachments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          kind: true,
          title: true,
          category: true,
          url: true,
          originalName: true,
          fileSize: true,
          createdAt: true,
        },
      },
      _count: { select: { activities: true, attachments: true } },
    },
    orderBy: [
      { reportedDate: sortDir },
      { projectCode: sortDir },
      { createdAt: sortDir },
    ],
  });

  // In-memory Thai-safe case-insensitive filtering (consistent across SQLite & Postgres)
  const filtered = projects.filter((p) => {
    if (specifier && specifier !== "ALL") {
      const names = p.specifierNames.split(",").map((s) => s.trim());
      if (!names.includes(specifier)) return false;
    }
    if (quoter && quoter !== "ALL") {
      if ((p.quoterName || "").trim() !== quoter) return false;
    }
    if (year && year !== "ALL") {
      const yearBE = String(new Date(p.reportedDate).getFullYear() + 543);
      if (yearBE !== year) return false;
    }
    if (model) {
      const hitModel = p.specItems.some((item) =>
        item.modelName.toLowerCase().includes(model)
      );
      if (!hitModel) return false;
    }
    if (q) {
      const haystack = [
        p.projectCode,
        p.projectName,
        p.projectDescription,
        p.ownerName,
        p.siteLocation,
        p.specifierNames,
        p.quoterName,
        p.architectCompany,
        p.architectContact,
        p.contractorInquiry,
        p.contractorWon,
        p.competitors,
        p.notes,
        ...p.specItems.map(
          (i) =>
            `${i.modelName} ${i.application || ""} ${i.materialFinish || ""} ${i.specPriceText || ""}`
        ),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  // Collect filter facets from full dataset
  const specifierSet = new Set<string>();
  const quoterSet = new Set<string>();
  const yearSet = new Set<string>();
  for (const p of projects) {
    p.specifierNames
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((s) => specifierSet.add(s));
    if (p.quoterName) quoterSet.add(p.quoterName.trim());
    yearSet.add(String(new Date(p.reportedDate).getFullYear() + 543));
  }

  return NextResponse.json({
    projects: filtered,
    totalCount: projects.length,
    facets: {
      specifiers: Array.from(specifierSet).sort(),
      quoters: Array.from(quoterSet).sort(),
      years: Array.from(yearSet).sort().reverse(),
    },
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "ข้อมูลโครงการไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const reportedDate = d.reportedDate ? new Date(d.reportedDate) : new Date();
    const validDate = Number.isNaN(reportedDate.getTime())
      ? new Date()
      : reportedDate;

    const projectCode = await generateNextProjectCode(validDate);
    const normalizedSpecifiers = normalizePersonNames(d.specifierNames);
    const normalizedQuoter = normalizePersonNames(d.quoterName) || null;

    const created = await prisma.project.create({
      data: {
        projectCode,
        reportedDate: validDate,
        projectName: d.projectName.trim(),
        projectDescription: d.projectDescription?.trim() || null,
        ownerName: d.ownerName?.trim() || null,
        siteLocation: d.siteLocation?.trim() || null,
        installYear: d.installYear?.trim() || null,
        specifierNames: normalizedSpecifiers || user.displayName,
        quoterName: normalizedQuoter,
        architectCompany: d.architectCompany?.trim() || null,
        architectContact: d.architectContact?.trim() || null,
        contractorInquiry: d.contractorInquiry?.trim() || null,
        contractorWon: d.contractorWon?.trim() || null,
        competitors: d.competitors?.trim() || null,
        status: d.status,
        estimatedValue: toNullableFloat(d.estimatedValue),
        notes: d.notes?.trim() || null,
        createdById: user.id,
        specItems: {
          create: d.specItems.map((item, idx) => ({
            modelName: item.modelName.trim(),
            application: item.application?.trim() || null,
            materialFinish: item.materialFinish?.trim() || null,
            thickness: item.thickness?.trim() || null,
            quantity: toNullableFloat(item.quantity),
            unit: item.unit || "ตร.ม.",
            quantityText: item.quantityText?.trim() || null,
            specPrice: toNullableFloat(item.specPrice),
            specPriceText: item.specPriceText?.trim() || null,
            notes: item.notes?.trim() || null,
            sortOrder: idx,
          })),
        },
        attachments:
          d.driveLinks && d.driveLinks.length > 0
            ? {
                create: d.driveLinks.map((link) => ({
                  kind: "DRIVE_LINK",
                  title: link.title.trim(),
                  url: link.url.trim(),
                  category: link.category || "DRIVE_FOLDER",
                  uploadedById: user.id,
                })),
              }
            : undefined,
        activities: {
          create: {
            action: "CREATED",
            message: `แจ้งลงทะเบียนโครงการวางสเปค (${d.specItems.map((i) => i.modelName).join(", ")})`,
            authorName: user.displayName,
            userId: user.id,
          },
        },
      },
      include: {
        specItems: true,
        attachments: true,
        activities: true,
      },
    });

    return NextResponse.json({ project: created }, { status: 201 });
  } catch (err) {
    console.error("Create project error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกโครงการได้" },
      { status: 500 }
    );
  }
}
