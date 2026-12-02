import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB (stored directly in database for persistent cloud hosting)

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) {
    return NextResponse.json({ error: "ไม่พบโครงการนี้" }, { status: 404 });
  }

  const contentType = req.headers.get("content-type") || "";

  // Case 1: Google Drive / External Link (JSON)
  if (contentType.includes("application/json")) {
    const body = await req.json();
    const url = String(body.url || "").trim();
    const title = String(body.title || "").trim() || "เอกสาร Google Drive";
    const category = String(body.category || "DRIVE_FOLDER");

    if (!url || !/^https?:\/\//i.test(url)) {
      return NextResponse.json(
        { error: "กรุณากรอกลิงก์ที่ขึ้นต้นด้วย http:// หรือ https://" },
        { status: 400 }
      );
    }

    const attachment = await prisma.attachment.create({
      data: {
        projectId: id,
        kind: "DRIVE_LINK",
        title,
        category,
        url,
        uploadedById: user.id,
      },
      select: {
        id: true,
        projectId: true,
        kind: true,
        title: true,
        category: true,
        url: true,
        originalName: true,
        mimeType: true,
        fileSize: true,
        createdAt: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        projectId: id,
        action: "ATTACHMENT_ADDED",
        message: `แนบลิงก์เอกสาร: ${title}`,
        authorName: user.displayName,
        userId: user.id,
      },
    });

    return NextResponse.json({ attachment }, { status: 201 });
  }

  // Case 2: Direct File Upload stored persistently in DB (safe on Render Free Tier)
  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file");
    const titleInput = String(formData.get("title") || "").trim();
    const category = String(formData.get("category") || "OTHER");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือกไฟล์ที่ต้องการอัปโหลด" },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          error:
            "ไฟล์มีขนาดใหญ่เกิน 10 MB (สำหรับไฟล์แบบขนาดใหญ่ แนะนำให้อัปโหลดขึ้น Google Drive แล้วแนบลิงก์แทน)",
        },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const fileBuffer = Buffer.from(bytes);

    const attachment = await prisma.attachment.create({
      data: {
        projectId: id,
        kind: "UPLOADED_FILE",
        title: titleInput || file.name,
        category,
        originalName: file.name,
        mimeType: file.type || "application/octet-stream",
        fileSize: file.size,
        fileData: fileBuffer,
        uploadedById: user.id,
      },
      select: {
        id: true,
        projectId: true,
        kind: true,
        title: true,
        category: true,
        url: true,
        originalName: true,
        mimeType: true,
        fileSize: true,
        createdAt: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        projectId: id,
        action: "ATTACHMENT_ADDED",
        message: `อัปโหลดไฟล์เอกสาร: ${attachment.title}`,
        authorName: user.displayName,
        userId: user.id,
      },
    });

    return NextResponse.json({ attachment }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported Content-Type" }, { status: 400 });
}
