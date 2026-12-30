import { normalize } from "node:path";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { transformSync } from "esbuild";
import { createHash } from "node:crypto";
cpSync("web", "dist", {
  recursive: true,
  filter: (p) => !["web/js", "web/lesson"].map(x => normalize(x)).includes(normalize(p)),
});
const read = (p) => readFileSync(p, "utf8");
const VERSION = JSON.parse(read("package.json")).version || "0";
const stamp = (src) => src.replaceAll("__VERSION__", VERSION);
let html = read("web/index.html");
let runtime = "";
html = html.replace(
  /<script[^>]*src="(\/js\/[^?]+)\?v=[^"]+"[^>]*><\/script>/g,
  (_, path) => {
    const code = read("web" + path);
    if (path === "/js/boot.js")
      return `<script src="/boot.js?v=${VERSION}"></script>`;
    runtime += "\n;\n" + code;
    return "";
  },
);
const emit = (name, src) =>
  writeFileSync(
    "dist/" + name,
    transformSync(src, {
      target: "es2022",
      minifyWhitespace: true,
      minifySyntax: true,
      legalComments: "inline",
    }).code,
  );
emit("boot.js", stamp(read("web/js/boot.js")));
emit("assets/engine.js", "'use strict';\n" + stamp(runtime));
const tag = (p) =>
  "/assets/" +
  p +
  "?v=" +
  createHash("sha256")
    .update(read("dist/assets/" + p))
    .digest("hex")
    .slice(0, 12);
writeFileSync(
  "dist/index.html",
  stamp(html)
    .replace(
      /(\/css\/[^"?]+|\/boot.js)\?v=[^"]+/g,
      (url, path) =>
        path +
        "?v=" +
        createHash("sha256")
          .update(readFileSync("dist" + path))
          .digest("hex")
          .slice(0, 12),
    )
    .replace(
      "</head>",
      `<link rel="stylesheet" href="${tag("matsu.css")}"><script defer src="${tag("studio.js")}"></script><script defer id="atlas-app" src="${tag("engine.js")}"></script></head>`,
    ),
);
writeFileSync("dist/sw.js", stamp(read("web/sw.js")));
cpSync("web/js/core/sounds.js", "dist/js/core/sounds.js");
cpSync(
  "node_modules/markdown-it/dist/markdown-it.min.js",
  "dist/vendor/markdown-it.min.js",
);
cpSync(
  "node_modules/@highlightjs/cdn-assets/highlight.min.js",
  "dist/vendor/highlight.min.js",
);
