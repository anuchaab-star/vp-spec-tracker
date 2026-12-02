import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "vp_spec_session";

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  role: "ADMIN" | "SPECIFIER";
  email: string | null;
}

function getSecretKey() {
  const secret =
    process.env.JWT_SECRET ||
    "vp-spec-tracker-local-secret-change-in-production-2026";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<{ sub: string; username: string; role: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || typeof payload.sub !== "string") return null;
    return {
      sub: payload.sub,
      username: String(payload.username || ""),
      role: String(payload.role || "SPECIFIER"),
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.FORCE_HTTPS === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 14, // 14 days
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      email: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role as SessionUser["role"],
    email: user.email,
  };
}

export function canEditFullProject(
  user: SessionUser,
  project: { createdById: string | null; specifierNames: string }
): boolean {
  if (user.role === "ADMIN") return true;
  if (user.role === "SPECIFIER") {
    if (project.createdById === user.id) return true;
    const names = project.specifierNames
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.includes(user.displayName)) return true;
    // Allow specifiers to update unassigned imported projects too
    if (!project.specifierNames || project.specifierNames === "ไม่ระบุ") {
      return true;
    }
  }
  return false;
}

export function canUpdateQuoteAndStatus(user: SessionUser): boolean {
  return user.role === "ADMIN" || user.role === "SPECIFIER";
}
