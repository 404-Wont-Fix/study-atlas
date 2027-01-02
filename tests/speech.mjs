import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";

const worker = (
  await import(
    "data:text/javascript;base64," +
      readFileSync("api/_worker.js").toString("base64")
  )
).default;
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("database/init.sql", "utf8"));
db.exec(readFileSync("tests/fixtures/migrations/upgrade-ai.sql", "utf8"));
let calls = 0;
const env = {
  TOKEN: "sy1_" + randomBytes(32).toString("hex"),
  AI_ENABLED: "true",
  AI: {
    async run() {
      calls++;
      return good;
    },
  },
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
const call = async (path, data, token = env.TOKEN) => {
  const r = await worker.fetch(
    new Request("https://example.org/api/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: data ? JSON.stringify(data) : undefined,
    }),
    env,
  );
  const json = await r.json();
  return { status: r.status, json };
};
const preset = "mimo-v2.5-tts",
  design = preset + "-voicedesign",
  clone = preset + "-voiceclone";
const secret = randomBytes(16).toString("hex"),
  config = { provider: "mimo", key: secret };
assert.equal((await call("speech/config", config)).status, 503);
env.AI_SECRET = randomBytes(32).toString("hex");
assert.equal((await call("speech/config", config)).json.configured, true);
assert.ok(!JSON.stringify((await call("speech/config")).json).includes(secret));
assert.ok(
  !db
    .prepare("select encrypted from speech_keys")
    .get()
    .encrypted.includes(secret),
);
assert.equal((await call("speech/config", undefined, "invalid")).status, 401);
let request;
const wav = Buffer.from("RIFF1234WAVE" + "a".repeat(40)).toString("base64");
const mock = async (url, init) => {
  assert.equal(url, "https://api.xiaomimimo.com/v1/chat/completions");
  assert.equal(init.headers["api-key"], secret);
  request = JSON.parse(init.body);
  return Response.json({ choices: [{ message: { audio: { data: wav } } }] });
};
globalThis.fetch = mock;
const base = {
  provider: "mimo",
  text: "My apple.",
  accent: "en-US",
  mood: "自然",
  rate: 0.65,
};
for (const item of [
  { model: preset, voice: "Mia" },
  { model: design, design: "温柔的教师" },
  { model: clone, reference: "data:audio/wav;base64," + wav },
  {
    model: clone,
    reference:
      "data:audio/mpeg;base64," +
      Buffer.from("ID3123456789abcd").toString("base64"),
  },
]) {
  const result = await call("speech/play", { ...base, ...item });
  assert.equal(result.json.audio, wav);
  assert.equal(request.model, item.model);
  assert.equal(request.audio.voice, item.voice ?? item.reference);
  assert.equal(request.messages[1].content, base.text);
  assert.equal(request.messages[1].role, "assistant");
  assert.ok(request.messages[0].content.includes("放慢"));
  assert.equal(
    request.audio.optimize_text_preview,
    item.model === design ? false : undefined,
  );
}
for (const item of [
  { model: "bad" },
  { model: preset, voice: "bad" },
  { model: clone, reference: "https://example.com" },
  { model: design, design: "" },
]) {
  assert.equal((await call("speech/play", { ...base, ...item })).status, 400);
}
// Token Plan：独立地址与 tp- Key，不能与普通 API 混用
const tpKey = "tp-" + randomBytes(16).toString("hex");
let tpURL = "";
globalThis.fetch = async (url, init) => {
  tpURL = url;
  assert.equal(init.headers["api-key"], tpKey);
  return Response.json({ choices: [{ message: { audio: { data: wav } } }] });
};
const tpConfig = await call("speech/config", { provider: "mimoToken", key: tpKey });
assert.equal(tpConfig.json.configured, true, "Token Plan 密钥应单独保存");
const tpPlay = await call("speech/play", {
  ...base,
  provider: "mimoToken",
  model: preset,
  voice: "Milo",
});
assert.equal(tpPlay.status, 200);
assert.equal(tpURL, "https://token-plan-cn.xiaomimimo.com/v1/chat/completions");
assert.equal(
  (await call("speech/config", { provider: "mimoToken", key: "sk-wrong-key-1234" })).status,
  400,
  "Token Plan 不接受 sk- Key",
);
await call("speech/config", { provider: "mimoToken", remove: true });

globalThis.fetch = async () => new Response(secret, { status: 429 });
const err = await call("speech/play", {
  ...base,
  model: preset,
  voice: "Milo",
});
assert.equal(err.status, 502);
assert.ok(!JSON.stringify(err).includes(secret));
assert.equal(
  (await call("speech/config", { provider: "mimo", remove: true })).json
    .configured,
  false,
);
console.log(
  "Three speech models, secret storage, invalid requests and upstream failure passed",
);
