import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.user.count();
    return NextResponse.json({ status: "ok", db: "connected" });
  } catch (err) {
    console.error("Health check error:", err);
    return NextResponse.json(
      { status: "error", db: "disconnected" },
      { status: 500 }
    );
  }
}
