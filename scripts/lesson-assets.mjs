import { readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const assets = runInNewContext(
  readFileSync("web/lesson/art.js", "utf8") +
    "\n;({...art,guest:catFace(true)})",
);
const quote = (s) => "'" + s.replaceAll("'", "''") + "'";
const sql = [
  "CREATE TABLE IF NOT EXISTS lesson_svg (asset TEXT PRIMARY KEY, svg TEXT NOT NULL, rev INTEGER DEFAULT 1);",
];
for (const [id, svg] of Object.entries(assets))
  sql.push(
    "INSERT OR IGNORE INTO lesson_svg(asset,svg) VALUES(" +
      quote(id) +
      "," +
      quote(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
          svg +
          "</svg>",
      ) +
      ");",
  );
writeFileSync("database/lesson-assets.sql", sql.join("\n") + "\n");
