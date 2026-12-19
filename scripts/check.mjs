import { readFile } from "node:fs/promises";
import vm from "node:vm";
import path from "node:path";
const files = ["js/app.js", "js/pxs-addons.js", "js/auth-preview.js", "js/pxs-auth.js", "js/pxs-config.js", "js/pxs-dashboard.js", "js/community-hub.js"];
for (const file of files) { const source = await readFile(new URL(`../${file}`, import.meta.url), "utf8"); new vm.Script(source, { filename: file }); console.log(`syntax ok: ${file}`); }
