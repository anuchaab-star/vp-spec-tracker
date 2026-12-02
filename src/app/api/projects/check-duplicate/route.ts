import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { findPotentialDuplicates } from "@/lib/project-code";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const matches = await findPotentialDuplicates({
      projectName: body.projectName,
      architectCompany: body.architectCompany,
      siteLocation: body.siteLocation,
      ownerName: body.ownerName,
      excludeId: body.excludeId,
    });

    return NextResponse.json({ matches });
  } catch (err) {
    console.error("Duplicate check error:", err);
    return NextResponse.json({ matches: [] });
  }
}
