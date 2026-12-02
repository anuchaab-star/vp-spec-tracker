import { execSync, spawn } from "node:child_process";

const port = process.env.PORT || "3000";

console.log("[render-start] Syncing database schema with Prisma db push...");
execSync("node ./node_modules/prisma/build/index.js db push --skip-generate", {
  stdio: "inherit",
});

console.log("[render-start] Ensuring default users are seeded...");
execSync("node ./node_modules/tsx/dist/cli.mjs prisma/seed.ts", {
  stdio: "inherit",
});

console.log(`[render-start] Starting Next.js on 0.0.0.0:${port}...`);
const child = spawn(
  "node",
  ["./node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", port],
  { stdio: "inherit" }
);

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
