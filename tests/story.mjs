import assert from "node:assert/strict";
import { buildMessages, validateTaskResult } from "../backend/ai/tasks.js";
const words = [
  { word: "cat", zh: "猫", miss: true },
  { word: "cup", zh: "杯子" },
];
const input = { words, round: "one" };
const messages = buildMessages("story", input, { maxOutputTokens: 600 });
assert.ok(messages.messages[1].content.includes("cat"));
const raw = {
  title: "测试",
  intro: "测试旁白",
  lines: ["My cup!", "My cat!", "My cup?", "My cat."].map((say, i) => ({
    who: i % 2 ? "A" : "B",
    say,
    zh: "测试行",
    mode: i === 1 ? "tiles" : "read",
    prop: "",
  })),
  gloss: { my: "我的" },
  ask: "测试问题",
  options: ["甲", "乙", "丙"],
  why: "说明",
};
assert.equal(validateTaskResult("story", input, raw).lines.length, 4);
for (const bad of [
  { options: ["一", "一", "二"] },
  { title: "<script>" },
  { lines: [] },
  { gloss: {} },
  { lines: [{ ...raw.lines[0], prop: "unknown" }, ...raw.lines.slice(1)] },
]) {
  assert.throws(() => validateTaskResult("story", input, { ...raw, ...bad }), {
    code: "AI_INVALID_OUTPUT",
  });
}
assert.throws(() => buildMessages("story", { words: [] }, {}), {
  code: "AI_INPUT",
});
console.log("Story contract passed");
