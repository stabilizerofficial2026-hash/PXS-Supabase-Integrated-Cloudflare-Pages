import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Guards three things that have broken the deployed site before:
//  1. local src/href targets in HTML pages that do not exist,
//  2. service-worker precache entries that do not exist,
//  3. public pages linking to repo files that scripts/build.mjs does not publish.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const exists = (p) => stat(path.join(root, p)).then((s) => s.isFile(), () => false);
const problems = [];

const pages = [...(await readdir(root)).filter((n) => n.endsWith(".html")), "components/brand.html"];
const publishedList = [...(await readFile(path.join(root, "scripts/build.mjs"), "utf8")).matchAll(/^\s*"([^"]+)",?\s*$/gm)].map((m) => m[1]);
const published = (rel) => publishedList.some((p) => rel === p || rel.startsWith(p + "/"));

for (const page of pages) {
  const html = await readFile(path.join(root, page), "utf8");
  for (const m of html.matchAll(/(?:src|href|poster)=["']([^"'#?]+)(?:[?#][^"']*)?["']/g)) {
    const ref = m[1];
    if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/)/.test(ref)) continue;
    if (!/\.(html|css|js|svg|png|jpe?g|webp|mp4|webmanifest|json|md)$/i.test(ref)) continue;
    const rel = path.posix.normalize(ref.startsWith("/") ? ref.slice(1) : path.posix.join(path.posix.dirname(page), ref));
    if (!(await exists(rel))) problems.push(`${page}: missing local target ${ref}`);
    else if (!published(rel)) problems.push(`${page}: links to ${ref} but build.mjs does not publish it`);
  }
}

const sw = await readFile(path.join(root, "service-worker.js"), "utf8");
for (const m of sw.matchAll(/^\s*"(\/[^"]+\.[a-z0-9]+)",?\s*$/gim)) {
  if (!(await exists(m[1].slice(1)))) problems.push(`service-worker.js: precache entry missing ${m[1]}`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("link checks passed: local references, service-worker precache and published targets");
