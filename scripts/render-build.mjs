import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = process.cwd();
const pgSchema = path.join(root, "prisma", "schema.postgresql.prisma");
const mainSchema = path.join(root, "prisma", "schema.prisma");

const dbUrl = process.env.DATABASE_URL || "";
const isPostgres =
  dbUrl.startsWith("postgres://") ||
  dbUrl.startsWith("postgresql://") ||
  process.env.RENDER === "true";

if (isPostgres && fs.existsSync(pgSchema)) {
  console.log("[render-build] Switching Prisma schema to PostgreSQL...");
  fs.copyFileSync(pgSchema, mainSchema);
} else {
  console.log("[render-build] Using default Prisma schema.");
}

console.log("[render-build] Generating Prisma Client...");
execSync("node ./node_modules/prisma/build/index.js generate", {
  stdio: "inherit",
});

console.log("[render-build] Building Next.js production app...");
execSync("node ./node_modules/next/dist/bin/next build", {
  stdio: "inherit",
});
