import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const att = await prisma.attachment.findUnique({ where: { id } });

  if (!att || att.kind !== "UPLOADED_FILE") {
    return NextResponse.json({ error: "ไม่พบไฟล์นี้" }, { status: 404 });
  }

  let buffer: Buffer | null = null;

  if (att.fileData) {
    buffer = Buffer.from(att.fileData);
  } else if (att.storedName) {
    const uploadDir = path.resolve(
      process.cwd(),
      process.env.UPLOAD_DIR || "./uploads"
    );
    const filePath = path.join(uploadDir, path.basename(att.storedName));
    if (fs.existsSync(filePath)) {
      buffer = fs.readFileSync(filePath);
    }
  }

  if (!buffer) {
    return NextResponse.json({ error: "ไม่พบข้อมูลไฟล์" }, { status: 404 });
  }

  const safeName = encodeURIComponent(att.originalName || att.title);

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": att.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename*=UTF-8''${safeName}`,
      "Content-Length": String(buffer.length),
    },
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const att = await prisma.attachment.findUnique({
    where: { id },
    select: { id: true, kind: true, storedName: true, uploadedById: true },
  });
  if (!att) {
    return NextResponse.json({ error: "ไม่พบไฟล์นี้" }, { status: 404 });
  }

  if (user.role !== "ADMIN" && att.uploadedById !== user.id) {
    return NextResponse.json(
      { error: "เฉพาะผู้ที่แนบไฟล์หรือ Admin เท่านั้นที่ลบได้" },
      { status: 403 }
    );
  }

  if (att.kind === "UPLOADED_FILE" && att.storedName) {
    const uploadDir = path.resolve(
      process.cwd(),
      process.env.UPLOAD_DIR || "./uploads"
    );
    const filePath = path.join(uploadDir, path.basename(att.storedName));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  await prisma.attachment.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
