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
const fork = [
  { label: "猫", say: "My cat.", zh: "我的猫。" },
  { label: "杯子", say: "My cup.", zh: "我的杯子。" },
];
const branched = validateTaskResult("story", input, {
  ...raw,
  fork,
  evidence: 1,
});
assert.equal(branched.fork[1].next, "resume");
assert.notEqual(branched.fork[0].optionId, branched.fork[1].optionId);
for (const change of [
  { fork: [fork[0], fork[0]] },
  { fork: [{ ...fork[0], next: "loop" }, fork[1]] },
  { evidence: 99 },
]) {
  assert.throws(() =>
    validateTaskResult("story", input, { ...raw, ...change }),
  );
}
const strictInput = {
  ...input,
  strict: true,
  words: [
    { ...words[0], history: true },
    { ...words[1], history: false },
  ],
};
assert.throws(() => validateTaskResult("story", strictInput, raw));
assert.equal(
  validateTaskResult("story", strictInput, { ...raw, fork, evidence: 1 })
    .evidence,
  1,
);
assert.throws(() =>
  validateTaskResult(
    "story",
    { ...strictInput, blocked: ["my"] },
    { ...raw, fork, evidence: 1 },
  ),
);
import { scopeOf, evidence } from "../backend/learning/scope.js";
const rules = [
  { kind: "word", key: "cat", status: "retired" },
  { kind: "phrase", key: "my cup", status: "verified" },
];
assert.deepEqual(scopeOf(rules, ["cat"], ["cup"]), {
  test: ["phrase:my cup"],
  guide: ["word:cup"],
  deny: ["word:cat"],
});
const attempt = { entry_id: "cat", ability: "recall", solo: true, ok: true };
assert.equal(evidence([attempt])[0].errors, 0);
assert.equal(
  evidence([
    { ...attempt, ok: false },
    { ...attempt, retry: true },
  ])[0].errors,
  1,
);
