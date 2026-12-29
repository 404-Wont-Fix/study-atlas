import { readFileSync as read, writeFileSync } from "node:fs";
const source = (f) => read("web/lesson/" + f, "utf8");
const js = source("art.js") + "\n;" + source("lesson.js");
const css = source("lesson.css").replace(
  /\.\.\/assets\/(.*?\.woff2)/g,
  (_, name) =>
    "data:font/woff2;base64," + read("dist/assets/" + name).toString("base64"),
);
const page = source("index.html")
  .replace(/<link [^>]*lesson.css[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    /<script src="art.js">[\s\S]*?<\/script>\s*<script src="lesson.js"><\/script>/,
    () =>
      "<script>" +
      js.replace(
        /\.\.\/audio\/(\w+\.mp3)/g,
        (_, name) =>
          "data:audio/mpeg;base64," +
          read("web/audio/" + name).toString("base64"),
      ) +
      "</script>",
  );
writeFileSync(process.argv[2] || "Study-Atlas-Preview.html", page);
