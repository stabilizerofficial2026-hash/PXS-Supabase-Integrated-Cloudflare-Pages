import { cp, mkdir, rm, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist");

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

// Keep every public route and PWA entry-point in the Pages artifact.
// Omitting community.html here caused the Community Hub source to exist in
// GitHub while the deployed /community.html route returned 404.
const publicFiles = [
  "index.html",
  "intro.html",
  "login.html",
  "dashboard.html",
  "ecosystem.html",
  "community-programs.html",
  "member-profile.html",
  "community.html",
  "job-fair.html",
  "install.html",
  "security.html",
  "whitepaper.html",
  "knowledge.html",
  "academy.html",
  "manifest.webmanifest",
  "service-worker.js",
  "robots.txt",
  "sitemap.xml",
  "404.html",
  // knowledge.html, academy.html and whitepaper.html link to these two
  // documents by absolute URL, so they must be published with the site.
  "PAX_SILICA_WHITEPAPER.md",
  "PXS_GUIDE_KNOWLEDGE.md",
  "css",
  "js",
  "assets",
  "components",
  "_headers",
  "_redirects"
];

for (const name of publicFiles) {
  await cp(path.join(root, name), path.join(out, name), { recursive: true });
}

// Fail the Cloudflare build if a critical public route or install asset is
// accidentally removed from the published artifact in a future change.
const requiredOutputFiles = [
  "community.html",
  "job-fair.html",
  "install.html",
  "security.html",
  "community-programs.html",
  "knowledge.html",
  "academy.html",
  "dashboard.html",
  "ecosystem.html",
  "member-profile.html",
  "login.html",
  "manifest.webmanifest",
  "service-worker.js",
  "PAX_SILICA_WHITEPAPER.md",
  "PXS_GUIDE_KNOWLEDGE.md",
  "js/pwa.js",
  "js/pxs-ai-assistant.js",
  "js/pxs-official-news.js",
  "js/academy-progress.js",
  "js/ecosystem-journey.js",
  "js/community-polls.js",
  "js/community-recognitions.js",
  "js/community-contributions.js",
  "css/community-hub.css",
  "css/pwa.css",
  "assets/icons/pxs-app-icon.svg",
  "assets/icons/png/pxs-icon-180.png",
  "assets/icons/png/pxs-icon-192.png",
  "robots.txt",
  "sitemap.xml",
  "404.html"
];

for (const name of requiredOutputFiles) {
  const target = path.join(out, name);
  const info = await stat(target).catch(() => null);
  if (!info?.isFile()) {
    throw new Error(`Required Cloudflare Pages output is missing: ${name}`);
  }
}

console.log("PXS static site built and verified in dist/ for Cloudflare Pages.");
