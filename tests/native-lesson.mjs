import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const w = (
  await import(
    "data:text/javascript;base64," +
      readFileSync("api/_worker.js").toString("base64")
  )
).default;
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("database/init.sql", "utf8"));
db.exec(readFileSync("tests/fixtures/migrations/upgrade-ai.sql", "utf8"));
const env = {
  TOKEN: "sy1_" + randomBytes(32).toString("hex"),
  DB: {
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
    batch(arr) {
      db.exec("BEGIN");
      try {
        const rows = arr.map((a) => a.all());
        db.exec("COMMIT");
        return rows;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  },
};
let web = env.TOKEN,
  ai;
async function call(
  path,
  data,
  status = 200,
  key = path.startsWith("ai/") ? ai : web,
) {
  const body = JSON.stringify(data);
  const r = await w.fetch(
    new Request("https://example.org/api/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body,
    }),
    env,
  );
  const json = await r.json();
  assert.equal(r.status, status, path + " " + (json.error || ""));
  return json;
}
await call("ai/subjects", undefined, 401, web);
ai = (await call("ai-key", { action: "generate" })).key;
await call("ai/words", {
  words: [
    { word: "cup", meaning: "杯子" },
    { word: "pen", meaning: "笔" },
  ],
});
const { course, record, fromScene } = await import("../ui/lesson/course.ts");
const { validateScenePlan } = await import("../backend/learning/scenes.js");
const matchEvent = record(
  { mode: "match", id: "cup" },
  { id: "cup", word: "cup", meaning: "杯子", rev: 0, tries: 0 },
  "cup",
  true,
  false,
  1200,
  "2026-12-30",
);
assert.equal(matchEvent.kind, "听音选词");
assert.equal(matchEvent.ability, "audio_word");
assert.equal(matchEvent.input, "cup");
const plan = await call("study/plan");
const sample = { ...plan, date: "2026-12-30" };
const { words: deck, steps } = course(sample, { cup: "svg" });
assert.equal(deck.length, 2);
assert.equal(course({ ...sample, date: "2027-01-03" }, {}).steps.length, 0);
assert.equal(
  course({ ...sample, settings: { dailyNew: 0 } }, {}).words.length,
  0,
);
const tasks = ["spelling", "audio_word", "spelling"].map((ability) => ({
  ...plan.items[0],
  bucket: "aux",
  ability,
}));
assert.deepEqual(
  course({ ...sample, items: tasks }, {}).steps.map((s) => s.mode),
  ["gap", "listen"],
);
const design = {
  nodes: [
    {
      id: "word-1",
      template: "audio-choice",
      plugins: ["listen"],
      data: { word: "pen" },
    },
  ],
};
const safe = validateScenePlan(design, { words: deck, assets: ["cup"] });
assert.equal(
  fromScene(safe, deck, {})[0].id,
  deck.find((w) => w.word === "pen").id,
);
assert.throws(() =>
  validateScenePlan(
    {
      ...design,
      nodes: [{ ...design.nodes[0], data: { word: "pen", prop: "alien" } }],
    },
    { words: deck, assets: ["cup"] },
  ),
);
const batch = crypto.randomUUID();
const events = steps
  .filter((x) => x.mode !== "match")
  .map((s) =>
    record(
      s,
      deck.find((x) => x.id === s.id),
      "",
      true,
      false,
      2500,
      plan.date,
    ),
  );
const payload = { events, batch, round: batch, session: batch, route: "plan" };
assert.equal((await call("folio", payload)).rows.length, 2);
await call("folio", payload);
assert.equal(db.prepare("SELECT count(*) n FROM word_events").get().n, 6);
assert.equal(
  db.prepare("SELECT count(*) n FROM word_events WHERE ok=1").get().n,
  4,
);
db.exec(readFileSync("database/upgrade-11.1-lesson-knowledge.sql", "utf8"));
const row = (await call("lesson/catalog")).rows.find((x) => x.id === "listen");
await call("lesson/catalog", { ...row, enabled: false });
assert.equal(
  (await call("lesson/catalog")).rows.find((x) => x.id === "listen").enabled,
  0,
);
assert.ok(
  !(await call("lesson/scenes")).plugins.some((x) => x.id === "listen"),
);
await call("lesson/catalog", { ...row, enabled: true });
assert.ok((await call("lesson/scenes")).plugins.some((x) => x.id === "listen"));
const reward = { day: plan.date, source: "interactive-lesson" };
assert.equal((await call("lesson/rewards", reward)).currentDays, 1);
assert.equal((await call("lesson/rewards", reward)).duplicate, true);
console.log(
  "Native plan, abilities, grading, receipt, catalog and rewards passed",
);
