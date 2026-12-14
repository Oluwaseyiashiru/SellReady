// Packs the skill (SKILL.md, references, templates, prompts, LICENSE) into
// dist/sellready-skill.zip so visitors can upload it to Claude in one step.
import { readFileSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";

const root = fileURLToPath(new URL("../..", import.meta.url));
const out = fileURLToPath(new URL("../dist/sellready-skill.zip", import.meta.url));
const include = ["SKILL.md", "LICENSE", "README.md", "references", "templates", "prompts"];

const files = {};
function add(path) {
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path)) add(join(path, name));
    return;
  }
  files[`sellready/${relative(root, path).split("\\").join("/")}`] = readFileSync(path);
}
for (const item of include) add(join(root, item));

writeFileSync(out, zipSync(files, { level: 9 }));
console.log(`Wrote ${out} with ${Object.keys(files).length} files`);
