import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const message = String(body.message || "").trim();

  if (!message) {
    return NextResponse.json(
      { error: "กรุณากรอกข้อความบันทึกความคืบหน้า" },
      { status: 400 }
    );
  }

  const activity = await prisma.activityLog.create({
    data: {
      projectId: id,
      action: "NOTE",
      message,
      authorName: user.displayName,
      userId: user.id,
    },
  });

  return NextResponse.json({ activity }, { status: 201 });
}
