// 本地预览：dist 静态站点 + 真实后端 Worker + 本地 SQLite。
// 用法：node scripts/preview.mjs（需先 npm run build:web）
// 说明：仅用于本机预览；预览副本临时放行 http://localhost 的 API 地址，
// 正式构建仍强制 HTTPS，源码与 dist 均不被修改。
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const PORT = Number(process.env.PREVIEW_PORT || 4173);
const ROOT = resolve("dist");
const TOKEN =
  "sy1_" + createHash("sha256").update("study-atlas-local-preview").digest("hex");

if (!existsSync(join(ROOT, "index.html"))) {
  console.error("dist/ 尚未构建，请先运行 npm run build:web");
  process.exit(1);
}

// ---- 本地数据库（首次运行时初始化结构） ----
mkdirSync(".pi", { recursive: true });
const sqlite = new DatabaseSync(".pi/preview.sqlite");
const fresh = !sqlite
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='system_meta'")
  .get();
if (fresh) {
  for (const file of [
    "database/init.sql",
    "tests/fixtures/migrations/upgrade-ai.sql",
    "database/upgrade-11.1-lesson-knowledge.sql",
  ]) {
    sqlite.exec(readFileSync(file, "utf8"));
    console.log("初始化数据库结构：", file);
  }
}

// D1 风格包装，与 tests/folio.mjs 保持一致
function wrap(db) {
  return {
    prepare(sql) {
      const st = db.prepare(sql);
      let args = [];
      return {
        bind(...a) {
          args = a;
          return this;
        },
        first() {
          return st.get(...args);
        },
        run() {
          return { meta: st.run(...args) };
        },
        all() {
          return { results: st.all(...args) };
        },
      };
    },
    batch(list) {
      db.exec("BEGIN");
      try {
        const rows = list.map((s) => s.all());
        db.exec("COMMIT");
        return rows;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}

const env = { TOKEN, DB: wrap(sqlite) };
const worker = (
  await import(
    "data:text/javascript;base64," +
      readFileSync("api/_worker.js").toString("base64")
  )
).default;

async function workerCall(path, data) {
  const body = JSON.stringify(data ?? {});
  const r = await worker.fetch(
    new Request("http://localhost/api/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + TOKEN,
        "Content-Type": "application/json",
        "Content-Length": String(Buffer.byteLength(body)),
      },
      body: data ? body : undefined,
    }),
    env,
  );
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

// ---- 首次运行写入示例单词，便于直接体验互动学词 ----
const DEMO_WORDS = [
  { word: "cat", meaning: "猫", example: "The cat sleeps on the sofa." },
  { word: "dog", meaning: "狗", example: "The dog runs in the park." },
  { word: "cup", meaning: "杯子", example: "A cup of tea, please." },
  { word: "book", meaning: "书", example: "I read a book every night." },
  { word: "water", meaning: "水", example: "Drink some water." },
  { word: "apple", meaning: "苹果", example: "An apple a day." },
  { word: "school", meaning: "学校", example: "We walk to school." },
  { word: "friend", meaning: "朋友", example: "She is my good friend." },
  { word: "happy", meaning: "开心的", example: "The children look happy." },
  { word: "learn", meaning: "学习", example: "We learn English here." },
  { word: "music", meaning: "音乐", example: "Music makes me calm." },
  { word: "bread", meaning: "面包", example: "Bread and milk for breakfast." },
];
if (!sqlite.prepare("SELECT count(*) n FROM vocabulary").get().n) {
  if (!sqlite.prepare("SELECT s FROM subjects WHERE name='英语'").get())
    sqlite.prepare("INSERT INTO subjects(s,name) VALUES('en','英语')").run();
  const r = await workerCall("words", { words: DEMO_WORDS });
  console.log(
    r.status === 200
      ? "已写入示例单词 " + DEMO_WORDS.length + " 个"
      : "示例单词写入失败：" + JSON.stringify(r.json),
  );
}

// ---- 静态文件（预览副本临时放行 http://localhost） ----
const NEEDLE = 'u.protocol!=="https:"';
const PATCH =
  '(u.protocol!=="https:"&&!((location.hostname==="localhost"||location.hostname==="127.0.0.1")&&u.protocol==="http:"))';
let patchWarned = false;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".webmanifest": "application/manifest+json",
};

function serveStatic(res, pathname) {
  if (pathname === "/sw.js") {
    // 预览禁用离线缓存，避免改版后看到旧页面
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    return res.end("preview: service worker disabled");
  }
  let p = decodeURIComponent(pathname);
  if (p === "/") p = "/index.html";
  const file = resolve(join(ROOT, normalize(p)));
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    return res.end("404 Not Found");
  }
  if (file === join(ROOT, "assets", "engine.js")) {
    const src = readFileSync(file, "utf8");
    const patched = src.replace(NEEDLE, PATCH);
    if (patched === src && !patched.includes(PATCH)) {
      patchWarned = true;
      console.warn("[preview] 未找到 http 校验位置，http API 地址可能被拒绝");
    }
    res.writeHead(200, {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "no-store",
    });
    return res.end(patched);
  }
  res.writeHead(200, {
    "content-type": MIME[extname(file)] || "application/octet-stream",
    "cache-control": "no-store",
  });
  res.end(readFileSync(file));
}

async function serveApi(req, res, path) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  const headers = {
    authorization: req.headers.authorization || "",
    "content-type": req.headers["content-type"] || "application/json",
    "content-length": String(body.length),
    "cf-connecting-ip": req.socket.remoteAddress || "local",
  };
  if (req.headers.origin) headers.origin = String(req.headers.origin);
  const r = await worker.fetch(
    new Request("http://" + (req.headers.host || "localhost") + path, {
      method: req.method,
      headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
    }),
    env,
  );
  res.writeHead(r.status, {
    "content-type": r.headers.get("content-type") || "application/json",
    "cache-control": "no-store",
  });
  res.end(Buffer.from(await r.arrayBuffer()));
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://" + (req.headers.host || "localhost"));
    if (url.pathname.startsWith("/api/"))
      return await serveApi(req, res, url.pathname + url.search);
    return serveStatic(res, url.pathname);
  } catch (e) {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end(String((e && e.message) || e));
  }
}).listen(PORT, () => {
  console.log("");
  console.log("拾页英语 · 本地预览已启动");
  console.log("  地址：" + "http://localhost:" + PORT);
  console.log("  Token：" + TOKEN);
  console.log("");
  console.log("首次打开：连接对话框中 API 地址填 http://localhost:" + PORT);
  console.log("Token 粘贴上面这一行，然后点确认即可。");
  console.log("数据保存在 .pi/preview.sqlite，重启服务不会丢失。");
});
