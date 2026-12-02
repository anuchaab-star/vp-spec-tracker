import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { formatThaiDate, getStatusMeta } from "@/lib/constants";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const status = (searchParams.get("status") || "").trim();
  const specifier = (searchParams.get("specifier") || "").trim();
  const model = (searchParams.get("model") || "").trim().toLowerCase();
  const sort = (searchParams.get("sort") || "date_desc").trim();
  const sortDir: "asc" | "desc" = sort === "date_asc" ? "asc" : "desc";

  const projects = await prisma.project.findMany({
    where: status && status !== "ALL" ? { status } : undefined,
    include: {
      specItems: { orderBy: { sortOrder: "asc" } },
      attachments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          kind: true,
          title: true,
          url: true,
        },
      },
    },
    orderBy: [
      { reportedDate: sortDir },
      { projectCode: sortDir },
      { createdAt: sortDir },
    ],
  });

  const filtered = projects.filter((p) => {
    if (specifier && specifier !== "ALL") {
      const names = p.specifierNames.split(",").map((s) => s.trim());
      if (!names.includes(specifier)) return false;
    }
    if (model) {
      if (!p.specItems.some((i) => i.modelName.toLowerCase().includes(model))) {
        return false;
      }
    }
    if (q) {
      const hay = [
        p.projectCode,
        p.projectName,
        p.ownerName,
        p.siteLocation,
        p.specifierNames,
        p.quoterName,
        p.architectCompany,
        p.contractorWon,
        ...p.specItems.map((i) => i.modelName),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "V&P Spec Tracker";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("รายชื่อโครงการวางสเปค");

  sheet.columns = [
    { header: "รหัสโครงการ", key: "projectCode", width: 16 },
    { header: "วันที่แจ้ง", key: "reportedDate", width: 16 },
    { header: "ชื่อโครงการ", key: "projectName", width: 38 },
    { header: "เจ้าของงาน / สถานที่", key: "ownerLocation", width: 28 },
    { header: "รุ่นที่เสนอ", key: "modelName", width: 24 },
    { header: "จุดใช้งาน", key: "application", width: 18 },
    { header: "วัสดุ / ทำสี", key: "materialFinish", width: 20 },
    { header: "ปริมาณ", key: "quantity", width: 14 },
    { header: "ราคาวางสเปค", key: "specPrice", width: 18 },
    { header: "ผู้วางสเปค", key: "specifierNames", width: 18 },
    { header: "ผู้เสนอราคา", key: "quoterName", width: 15 },
    { header: "บ.ออกแบบ", key: "architectCompany", width: 26 },
    { header: "ผรม.ที่ได้ขาย", key: "contractorWon", width: 22 },
    { header: "คู่เทียบ", key: "competitors", width: 22 },
    { header: "สถานะ", key: "status", width: 18 },
    { header: "ลิงก์เอกสาร (Drive)", key: "driveLink", width: 28 },
    { header: "หมายเหตุ", key: "notes", width: 30 },
  ];

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FF334155" } },
      bottom: { style: "thin", color: { argb: "FF334155" } },
      left: { style: "thin", color: { argb: "FF334155" } },
      right: { style: "thin", color: { argb: "FF334155" } },
    };
  });

  for (const p of filtered) {
    const items = p.specItems.length > 0 ? p.specItems : [null];
    const firstDrive = p.attachments.find((a) => a.kind === "DRIVE_LINK" && a.url);
    const statusLabel = getStatusMeta(p.status).label;
    const ownerLocation = [p.ownerName, p.siteLocation].filter(Boolean).join(" / ");

    items.forEach((item, idx) => {
      const qtyStr = item
        ? item.quantityText ||
          (item.quantity ? `${item.quantity} ${item.unit}` : "")
        : "";
      const priceStr = item
        ? item.specPriceText || (item.specPrice ? String(item.specPrice) : "")
        : "";

      const row = sheet.addRow({
        projectCode: idx === 0 ? p.projectCode : "",
        reportedDate: idx === 0 ? formatThaiDate(p.reportedDate) : "",
        projectName: idx === 0 ? p.projectName : "",
        ownerLocation: idx === 0 ? ownerLocation : "",
        modelName: item?.modelName || "",
        application: item?.application || "",
        materialFinish: [item?.materialFinish, item?.thickness]
          .filter(Boolean)
          .join(" "),
        quantity: qtyStr,
        specPrice: priceStr,
        specifierNames: idx === 0 ? p.specifierNames : "",
        quoterName: idx === 0 ? p.quoterName || "" : "",
        architectCompany: idx === 0 ? p.architectCompany || "" : "",
        contractorWon: idx === 0 ? p.contractorWon || "" : "",
        competitors: idx === 0 ? p.competitors || "" : "",
        status: idx === 0 ? statusLabel : "",
        driveLink: idx === 0 && firstDrive?.url ? firstDrive.url : "",
        notes: idx === 0 ? p.notes || "" : item?.notes || "",
      });

      row.alignment = { vertical: "top", wrapText: true };
      if (idx === 0 && firstDrive?.url) {
        const linkCell = row.getCell("driveLink");
        linkCell.value = {
          text: firstDrive.title || "เปิด Google Drive",
          hyperlink: firstDrive.url,
        };
        linkCell.font = { color: { argb: "FF2563EB" }, underline: true };
      }

      if (idx === 0 && p.status === "WON") {
        row.getCell("status").fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD1FAE5" },
        };
        row.getCell("status").font = { bold: true, color: { argb: "FF065F46" } };
      } else if (idx === 0 && p.status === "LOST") {
        row.getCell("status").fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFFE4E6" },
        };
        row.getCell("status").font = { color: { argb: "FF9F1239" } };
      }
    });
  }

  sheet.views = [{ state: "frozen", ySplit: 1 }];

  const buffer = await workbook.xlsx.writeBuffer();
  const todayStr = new Date().toISOString().slice(0, 10);

  return new NextResponse(Buffer.from(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="VP-Spec-Projects-${todayStr}.xlsx"`,
    },
  });
}
