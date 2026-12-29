import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p) => readFileSync(p, "utf8");
const classes = (src) =>
  new Set(
    [...src.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.([A-Za-z][\w-]*)/g)].map(
      (m) => m[1],
    ),
  );

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : path.endsWith(".css") ? [path] : [];
  });
}

const legacyClasses = new Set();
for (const file of walk("web/css")) {
  for (const name of classes(read(file))) legacyClasses.add(name);
}

const newClasses = new Set();
for (const file of ["ui/matsu.css", "ui/studio.css", "ui/vocabulary/words.css"]) {
  for (const name of classes(read(file))) newClasses.add(name);
}

const allowlist = new Set(JSON.parse(read("scripts/css-collisions.json")));
const collisions = [...newClasses].filter((n) => legacyClasses.has(n)).sort();
const unexpected = collisions.filter((n) => !allowlist.has(n));
const stale = [...allowlist].filter((n) => !collisions.includes(n)).sort();

const report = {
  legacyClasses: legacyClasses.size,
  newClasses: newClasses.size,
  collisions: collisions.length,
  unexpected,
  stale,
};

if (unexpected.length || stale.length) {
  console.error("[css-overlap] 新旧样式类名冲突未收敛：");
  if (unexpected.length) {
    console.error("  新增冲突（请改名或加入 scripts/css-collisions.json）: " + unexpected.join(", "));
  }
  if (stale.length) {
    console.error("  allowlist 已失效（冲突已消失，请移除）: " + stale.join(", "));
  }
  console.error(JSON.stringify(report));
  process.exit(1);
}

console.log(
  `[css-overlap] 通过：旧 ${report.legacyClasses} 类 / 新 ${report.newClasses} 类 / 已知冲突 ${report.collisions} 个（未增长）`,
);
