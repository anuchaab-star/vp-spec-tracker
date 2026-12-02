import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  canEditFullProject,
  canUpdateQuoteAndStatus,
  getSessionUser,
} from "@/lib/auth";
import { getStatusMeta, normalizePersonNames } from "@/lib/constants";

function toNullableFloat(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
  return Number.isNaN(n) ? null : n;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findUnique({
    where: { id },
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
          mimeType: true,
          fileSize: true,
          createdAt: true,
          uploadedBy: { select: { displayName: true } },
        },
      },
      activities: { orderBy: { createdAt: "desc" } },
      createdBy: { select: { id: true, displayName: true, role: true } },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "ไม่พบโครงการนี้" }, { status: 404 });
  }

  return NextResponse.json({
    project,
    permissions: {
      canEditFull: canEditFullProject(user, project),
      canUpdateQuote: canUpdateQuoteAndStatus(user),
      canDelete: user.role === "ADMIN",
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.project.findUnique({
    where: { id },
    include: { specItems: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "ไม่พบโครงการนี้" }, { status: 404 });
  }

  const fullEdit = canEditFullProject(user, existing);
  const quoteEdit = canUpdateQuoteAndStatus(user);

  if (!fullEdit && !quoteEdit) {
    return NextResponse.json(
      { error: "คุณไม่มีสิทธิ์แก้ไขโครงการนี้" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const updateData: Record<string, unknown> = {};
    const changeLogs: string[] = [];

    // Quote & status fields (allowed for SPECIFIER and ADMIN)
    if (body.status !== undefined && body.status !== existing.status) {
      updateData.status = body.status;
      changeLogs.push(
        `เปลี่ยนสถานะจาก "${getStatusMeta(existing.status).label}" เป็น "${getStatusMeta(body.status).label}"`
      );
    }
    if (body.quoterName !== undefined) {
      const normalized = normalizePersonNames(body.quoterName) || null;
      if (normalized !== existing.quoterName) {
        updateData.quoterName = normalized;
        changeLogs.push(`อัปเดตผู้เสนอราคา: ${normalized || "-"}`);
      }
    }
    if (body.contractorInquiry !== undefined) {
      updateData.contractorInquiry = body.contractorInquiry?.trim() || null;
    }
    if (body.contractorWon !== undefined) {
      const nextContractor = body.contractorWon?.trim() || null;
      if (nextContractor !== existing.contractorWon) {
        updateData.contractorWon = nextContractor;
        changeLogs.push(`อัปเดต ผรม.ที่ได้ขาย: ${nextContractor || "-"}`);
      }
    }
    if (body.estimatedValue !== undefined) {
      updateData.estimatedValue = toNullableFloat(body.estimatedValue);
    }
    if (body.notes !== undefined) {
      updateData.notes = body.notes?.trim() || null;
    }

    // Core spec fields (allowed for ADMIN and project's SPECIFIER)
    if (fullEdit) {
      if (body.reportedDate) {
        const dt = new Date(body.reportedDate);
        if (!Number.isNaN(dt.getTime())) updateData.reportedDate = dt;
      }
      if (body.projectName !== undefined) {
        updateData.projectName = String(body.projectName).trim();
      }
      if (body.projectDescription !== undefined) {
        updateData.projectDescription = body.projectDescription?.trim() || null;
      }
      if (body.ownerName !== undefined) {
        updateData.ownerName = body.ownerName?.trim() || null;
      }
      if (body.siteLocation !== undefined) {
        updateData.siteLocation = body.siteLocation?.trim() || null;
      }
      if (body.installYear !== undefined) {
        updateData.installYear = body.installYear?.trim() || null;
      }
      if (body.specifierNames !== undefined) {
        const normSpec = normalizePersonNames(body.specifierNames);
        if (normSpec && normSpec !== existing.specifierNames) {
          updateData.specifierNames = normSpec;
          changeLogs.push(
            `แก้ไขเครดิตผู้วางสเปคจาก "${existing.specifierNames}" เป็น "${normSpec}"`
          );
        }
      }
      if (body.architectCompany !== undefined) {
        updateData.architectCompany = body.architectCompany?.trim() || null;
      }
      if (body.architectContact !== undefined) {
        updateData.architectContact = body.architectContact?.trim() || null;
      }
      if (body.competitors !== undefined) {
        updateData.competitors = body.competitors?.trim() || null;
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (fullEdit && Array.isArray(body.specItems) && body.specItems.length > 0) {
        await tx.specItem.deleteMany({ where: { projectId: id } });
        await tx.specItem.createMany({
          data: body.specItems.map(
            (item: Record<string, unknown>, idx: number) => ({
              projectId: id,
              modelName: String(item.modelName || "ไม่ระบุรุ่น").trim(),
              application: item.application ? String(item.application).trim() : null,
              materialFinish: item.materialFinish
                ? String(item.materialFinish).trim()
                : null,
              thickness: item.thickness ? String(item.thickness).trim() : null,
              quantity: toNullableFloat(item.quantity),
              unit: String(item.unit || "ตร.ม."),
              quantityText: item.quantityText ? String(item.quantityText).trim() : null,
              specPrice: toNullableFloat(item.specPrice),
              specPriceText: item.specPriceText
                ? String(item.specPriceText).trim()
                : null,
              notes: item.notes ? String(item.notes).trim() : null,
              sortOrder: idx,
            })
          ),
        });
      }

      const proj = await tx.project.update({
        where: { id },
        data: updateData,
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
              mimeType: true,
              fileSize: true,
              createdAt: true,
            },
          },
          activities: { orderBy: { createdAt: "desc" } },
        },
      });

      await tx.activityLog.create({
        data: {
          projectId: id,
          action:
            body.status && body.status !== existing.status
              ? "STATUS_CHANGED"
              : "UPDATED",
          message:
            changeLogs.length > 0
              ? changeLogs.join(" • ")
              : "อัปเดตข้อมูลรายละเอียดโครงการ",
          authorName: user.displayName,
          userId: user.id,
        },
      });

      return proj;
    });

    return NextResponse.json({ project: updated });
  } catch (err) {
    console.error("Update project error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกการแก้ไขได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่ลบโครงการได้" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  await prisma.project.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
