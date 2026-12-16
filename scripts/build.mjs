import { cp, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist");
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of ["index.html", "intro.html", "login.html", "dashboard.html", "whitepaper.html", "css", "js", "assets", "components", "_headers", "_redirects"]) {
  try { await cp(path.join(root, name), path.join(out, name), { recursive: true }); } catch (e) { if (e.code !== "ENOENT") throw e; }
}
console.log("PXS static site built to dist/ for Cloudflare Pages.");
