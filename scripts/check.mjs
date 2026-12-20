import { readFile, readdir } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const browserScripts = [
  "js/app.js",
  "js/pxs-addons.js",
  "js/auth-preview.js",
  "js/member-profile.js",
  "js/pxs-auth.js",
  "js/pxs-config.js",
  "js/pxs-dashboard.js",
  "js/community-hub.js",
  "js/pwa.js",
  "js/pxs-cinematic-intro.js",
  "js/pxs-intro-gallery.js",
  "js/pxs-pow-worker.js",
  "js/pxs-ai-assistant.js",
  "js/pxs-official-news.js",
  "js/pxs-sidebar.js",
  "js/pxs-productivity.js",
  "service-worker.js",
  "workers/pxs-guide-ai/worker.js"
];

for (const file of browserScripts) {
  const source = await readFile(new URL(file, root), "utf8");
  const parseable = file === "workers/pxs-guide-ai/worker.js"
    ? source.replace("export default", "const __worker_export__ = ")
    : source;
  new vm.Script(parseable, { filename: file });
  console.log(`syntax ok: ${file}`);
}

// Supabase CLI requires unique numeric migration versions. Fail CI if two
// migration filenames share a version, before a deploy can be blocked.
const migrationsDir = new URL("supabase/migrations/", root);
const migrationFiles = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql"));
const versions = new Map();
for (const name of migrationFiles) {
  const match = name.match(/^(\d+)_/);
  if (!match) throw new Error(`Migration filename has no numeric version: ${name}`);
  const version = match[1];
  if (versions.has(version)) {
    throw new Error(`Duplicate migration version ${version}: ${versions.get(version)} and ${name}`);
  }
  versions.set(version, name);
}
console.log(`migration versions ok: ${versions.size} unique files`);
