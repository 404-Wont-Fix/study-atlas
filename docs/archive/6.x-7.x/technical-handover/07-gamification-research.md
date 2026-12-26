# 07 · 第五阶段游戏化学习技术预研

> 状态：`[未实现]`；本文只做设计与可行性分析，未改代码、未改学习流程。目标是“后端决定学习内容，前端负责玩法生成与交互，学习引擎负责能力评价和记忆调度”。引用现有字段来自 `database/init.sql`、`backend/learning/*`、`web/js/learning/folio.js`/`night.js`/`stage.js`。

## 1. 当前单词数据包含什么

`vocabulary`（`database/init.sql:200`）：

| 字段 | 类型/用途 |
| --- | --- |
| `id` | 词条 id |
| `s` | 学科 id（英语固定 `en` 查询） |
| `word` | 拼写，限制 1–48 个字母 |
| `meaning` | 中文释义，1–160 |
| `example` | 一个例句，≤240 |
| `level` | 旧五级 ladder（0–4） |
| `streak/tries/errors/recalls/due` | 旧统计/兼容 |
| `lastBatch` | 旧批次镜像 |

`word_book` 视图还提供：

- `added/met/last/rev/state/seen`（来自 `word_path`）；
- `mastery`（来自 `word_meta`）；
- `info`（来自 `lesson_notes`）。

`lesson_notes.info` 是当前可编辑教学资料 JSON，前端 `lesson()`（`web/js/core/sounds.js:123`）实际读取：

- `pos` 词性/释义分组；
- `ipa` 英式音标；
- `variants` 其他读音/释义；
- `translation` 例句翻译；
- `syllables` 音节与重音说明；
- `guide` 拼读指导；
- `parts` 字母/音素拆分，格式 `[[letters, sounds], ...]`，必须能拼回 word 且 IPA 校验。

其他相关表：

- `word_forms`：`form/form_type/irregular/source/verified`（规则/不规则词形）。
- `word_contexts`：`sentence/translation/options/answer_key/explanation/source/status/prompt_version/checksum/last_used`。
- `phrases`：`text/normalized/kind/meaning/example/examples/info/tags`。
- `word_ability`：`error_types` JSON、`bad_positions` JSON、`solo_contexts` JSON、`weak/lapses/stability/difficulty`。

## 2. 词根、词缀、记忆词块、音节、音标、词性、多义项、例句、翻译、易混词

| 数据 | 现状 |
| --- | --- |
| 音节 | `lesson_notes.info.syllables` 可选字符串；不是结构化音节表 |
| 音标 | `info.ipa` 可选字符串；`lesson()` 校验 parts 时使用 |
| 词性 | `info.pos` 可选字符串；不是枚举/多词性数组 |
| 多义项 | **没有结构化多义项**；`meaning` 是单条中文串，可能用分号分隔；`variants` 是读音/释义补充文本 |
| 例句 | `vocabulary.example` 1 条 + `word_contexts.sentence` 可多条 | 
| 翻译 | `info.translation` 或 `word_contexts.translation` |
| 词根/词缀 | **没有**结构化字段；`info.guide`/`syllables` 只是文本 |
| 记忆词块 | **没有**独立 `chunks` 表/字段；`info.parts` 是音素/拼写分段，不等于词块 |
| 易混词/近义词 | **没有关系表**；前端 `candidates` 用同 POS/长度/释义近似，`soundTwin` 用同音小表 |
| 记忆法/提示 | `info.guide` 文本；没有难度/来源/审核状态 |
| 语境 | `word_contexts` 有结构化验证状态，但前端语境题当前主要用 `example` |
| 词形 | `word_forms` 有结构，但前端没有完整词形玩法 |
| 词块/固定搭配 | `phrases` 独立表，可作为搭配资源，不自动关联到词条 |

## 3. 需要新增的数据

按优先级建议：

1. **词义项**：`word_senses(id, word_id, pos, meaning_zh, meaning_en, order, tags, source, verified)`；不要继续把多义项塞进 `meaning`。
2. **词块/词根词缀**：`word_chunks(id, word_id, kind, text, meaning, position, source, verified)`；`kind` = prefix/root/suffix/memory_chunk；可支持“词块补全”。
3. **音节/音素**：结构化 `word_syllables`/`word_phonemes`，或把 `info.parts` 升级为 JSON schema 并加 validator；现在 `parts` 只是文本约束。
4. **易混词**：`word_relations(word_id, related_id, relation_type, direction, weight, source, verified)`；type = confusable/synonym/antonym/same_sound/same_root。
5. **句子排序资源**：`word_contexts` 增 `tokens JSON`、`token_order`/`answer_key` 或独立 `sentence_items(context_id, position, token, is_distractor)`；并保存 canonical 答案 hash。
6. **题目实例**：`quiz_instances(id, seed, game_type, entry_id, ability, resource_version, payload_json, answer_hash, expires)`；用于刷新恢复、服务端判分/审计。
7. **游戏事件扩展**：`word_events` 增 `game_type`, `seed`, `resource_id`, `answer_hash`, `assist_level`, `item_count`；或新建 `game_events` 并统一投影到 `word_events`。
8. **内容版本**：`word_senses/chunks/relations` 的 `verified/source/updated`；题目资源版本变更要让旧 seed 失效。

不建议只把这一切塞进 `lesson_notes.info` JSON：查询/审核/去重/分页都会变差；JSON 可作为展示缓存。

## 4. 当前数据能否支持六种玩法

| 玩法 | 当前可行性 | 结论 |
| --- | --- | --- |
| 词块补全 | 有 word + `info.parts`（音素段）但无 morph chunks | **部分**；可先用字母/音节，词块需新增 |
| 单词拼图 | 有 word，可生成字母块 | **可以**（前端） |
| 字母拼图 | 有 word + IPA/音素（部分词） | **可以**；音素版需 `parts` |
| 中英配对 | 有 word/meaning + pool | **可以**；干扰项质量有限 |
| 句子排序 | 有 `example`/`sentence`，但无 token/顺序资源 | **部分/需要后端**；英语空格分词可临时做，答案唯一性/中文翻译仍缺 |
| 智能干扰选项 | 有 pool/meaning/POS/IPA，但无关系表/向量 | **部分**；当前 `candidates` 只能算朴素干扰，不能称“智能” |

## 5. 哪些玩法可以完全在前端生成

可以前端生成（仍需服务端判分）：

- 单词拼图：乱序字母块、拖拽/点击装入。
- 字母拼图：字母 tile + 音素 label，前提是 `info.parts` 已校验。
- 中英配对：从 pool 取 4–6 对，洗牌；答案映射在本地。
- 词块补全（若已有结构化 chunks，或暂时用字母）：前端遮住 chunks，用户填/选。
- 句子排序（若后端提供 tokenized sentence）：前端只负责拖拽/排序；如果只有原句，前端可临时按空格 token 化，但答案/标点/多解不可靠。

## 6. 哪些需要后端或 AI 提供资源

需要后端/AI：

- **词块/词根词缀/多义项/易混关系**：需要资源生成 + 人工/规则核验；
- **智能干扰选项**：至少需要后端选择语义/词性/易混关系；AI 生成必须有 validator（唯一答案、无泄题、无重复、长度/范围）；
- **句子排序**：需要 token 序列、标点/大小写规则、标准顺序、可选翻译；AI 可生成候选，但必须服务端保存 canonical answer；
- **语境题**：需要 `word_contexts` 的 verified 资源；AI 生成内容不能直接进入 L4 的独立语境；
- **发音/音素**：现有音频/音素库；新增词需要人工/词典数据，不能让 AI 随意发明 IPA。

后端应返回“题面资源 + 答案 hash/验证规则”，不把完整答案和判分逻辑交给前端。

## 7. 统一题型扩展接口（建议）

```json
{
  "schema_version": 1,
  "question_id": "uuid",
  "game_type": "chunk_fill",
  "ability": "spelling",
  "entry_type": "word",
  "entry_id": "word-id",
  "form": "",
  "seed": "server-generated-hmac",
  "resource_version": "chunks-v1",
  "prompt": {"meaning": "旅程", "chunks": ["jour", "ney"]},
  "answer_format": "text",
  "answer_hash": "sha256(...)",
  "assist": {"allow_hint": true, "hint_level": 1},
  "fallback": {"game_type": "spelling", "reason": "resource_missing"}
}
```

流程建议：

1. 学习计划/路线选择 `ability` 和资源；
2. 服务端 `questionService.build(entry, ability, gameType, seed)` 生成 canonical spec；
3. 前端只渲染 `prompt`，不接收裸答案；
4. 提交 `POST /folio`（或 `/game/submit`）带 `question_id/seed/answer/assist`；
5. 服务端重新生成/校验答案，映射到 `ok/solo/help/guess/retry`，走既有 `engine.js`；
6. 复用 `word_events` 与 FSRS，不建立第二套掌握逻辑。

这样可以保留 `processLearningBatch` 为唯一评价入口，避免游戏自算 solo。

## 8. 不同玩法映射到现有学习能力

| 玩法 | 主能力 | 可选能力 | 备注 |
| --- | --- | --- | --- |
| 词块补全 | `spelling` | `recall`（隐藏整词）、`context`（句中词块） | 词块数据不改变能力代码 |
| 单词拼图 | `spelling` | `recall` | 拖拽字母，不应自动完成 |
| 字母拼图 | `spelling`/`phonics` | `audio_word` | 音素版用 `phonics` |
| 中英配对 | `meaning_en_zh` 或 `meaning_zh_en` | `audio_meaning`（听音配对） | 方向决定 ability；一次配对不要同时记两个能力 |
| 句子排序 | `context` | `meaning_zh_en` | 句子理解为主，不是拼写 |
| 智能干扰选项 | 父题型 ability（meaning/context/audio） | — | 只改变选项质量，不新增能力 |

不要为玩法新增 `game` 能力代码，否则会破坏九能力统计；玩法是呈现层，能力仍是九项。

## 9. 独立、提示、猜测、重试的区分

- 复用 `reason.js`：`independent_correct/first_exposure/same_round/too_soon/retry/corrected/guessed/hinted/incorrect/skipped`。
- 游戏额外传入：
  - `assist_level`: `none`/`highlight`/`auto_complete`/`reveal`/`solution_visible`；
  - `guess`: 用户点“猜的”；
  - `retry`: 服务端识别重试题目；
  - `hint_used`: 图标提示/首字母/音素提示。
- 服务端规则：任何 `assist_level != none`、显示答案、自动完成、直接匹配正确配对，都不能 `solo=1`；可按现有 `help/guess` 映射 Hard。
- 配对/排序的“整题一次提交” vs “逐项提交”：建议**逐目标一个事件 + `item_count`**，或整题事件但 `ok` 只有全对才算；否则 4 对配对会虚增 4 次正确。推荐先整题级别 `ok=all`，能力 n=1；后续做难度分层再细分。

## 10. 避免简单游戏造成 FSRS 虚假掌握

1. **不让前端直接决定 solo**：服务端用 question spec/answer hash/assist 重新算。
2. **答案不可见**：拼图/排序题在题面中不能同时显示答案；匹配题的翻译卡是选项，不等于答案泄露，但应标为 recognition，不能直接当 independent recall。
3. **不把猜测/提示/自动完成记为独立**：`assist_level` 作为硬门。
4. **唯一答案 + 资源核验**：同音/多解/标点/大小写要有 canonical；否则不判 solo。
5. **配对/排序采用整题 all-or-nothing** 或更低权重；不要按每个小格计 solo。
6. **题目资源版本/seed 过期**：旧题不可用于新能力；避免用旧答案刷分。
7. **独立回忆/拼写/听写保持输入型**：拼图只能作为练习/过渡，不能替代 L5 的 recall/spelling 证据，除非直接输入完整答案。
8. **服务端限制时间/尝试**：同一 question/round 只允许一次有效提交；重试不 solo。
9. **不要用游戏分数直接改 mastery**：只写 `word_events`，由 `engine.js` 重算。

## 11. 动态题目答案唯一性

- 选择/配对：选项 id + canonical entry id；distractor 不能等于答案、不能同 id、不能重复释义；服务端校验集合大小/唯一性（可复用 `candidates` + validator）。
- 拼图：字母 multiset 必须与目标词一致；答案必须能由 tile 组成；服务端比较 canonical normalized word。
- 词块：chunk 序列必须唯一拼回目标词；多解（同形异源）需 answer_key 多解或禁用。
- 排序：token 序列必须唯一（或保存多个可接受排列）；标点/大小写规范化；服务端答案 hash。
- AI 生成：validator 只接受唯一答案/不泄题/不重复/范围正确；不合格拒绝，不写入 verified。
- 保存 `answer_hash` + `resource_version`；客户端只拿到可见题面，不拿答案。

## 12. 刷新后恢复同一动态题

- 当前新回合已经保存在 `localStorage[round3]`，包含 `queue`（`opts/mask/labels/context/sentence/seed?` 尚未有 seed）；刷新会恢复同一队列。
- 游戏题需在 `round` 中保存 `question_id/seed/resource_version/prompt/answer_hash`，刷新后不重新随机。
- 跨设备/跨日恢复不应依赖 localStorage；建议服务端 `quiz_instances` 或 `learning_sessions` 保存题 spec（至少保存 seed/resource_id），客户端用 `question_id + seed` 重新取/重建。
- 如果资源在刷新间被修改，按 `resource_version` 失效并重新生成；旧答案不能再判分。

## 13. 是否应采用确定性随机种子

**建议采用**：

- 服务端生成 `seed = HMAC(secret, question_id + entry_id + ability + resource_version + round)`；不要用纯客户端 `Math.random()` 生成答案相关顺序。
- 前端用 seed 做可复现的 PRNG（例如 xorshift/PCG），生成字母顺序/选项顺序/干扰项排列；同一 seed 刷新一致。
- 服务端能重建同一题，校验答案；seed 不应包含答案明文。
- 随机种子只决定“呈现顺序/干扰项选择”，不能替代服务端答案校验。

## 14. 题型资源不足时的自动降级

现有 `prompt4` 已经在选项 <2 时改为输入/默写；新玩法应统一成 `QuestionBuilder` 的 fallback：

| 缺失 | 降级 |
| --- | --- |
| chunks 未核验 | 字母补全，再退到整词 recall |
| `parts` 不可用 | 不做 phonics，做 spelling/输入 |
| context 无 verified 句 | 用 `example`，再退到 meaning choice |
| 句子无 token/唯一答案 | 不做排序，做语境选择题 |
| 关系表无易混项 | 用现有 pool 干扰，质量标签“普通” |
| 题目资源/版本过期 | 重新生成或跳过，不阻塞回合 |
| AI 不可用 | 只用 D1/模板，不调用 AI |

每个降级记录 `source`/`fallback_reason`，让统计知道题型差异。

## 15. 当前前端是否支持拖拽、连线、拼图、粒子、复杂动画

- 现有 `scratch.js` 使用 Canvas 2D + Pointer Events，支持拖动/绘制/撤销/导出；说明指针拖拽基础具备。
- `stage.js` 有卡牌 fan 的 pointer move、CSS transform、requestAnimationFrame 粒子/音效。
- 无 WebGL、无物理引擎、无复杂布局动画库；拖拽/拼图/连线可以用原生 Pointer Events + CSS transform + Canvas 实现，复杂粒子/3D 需要额外开发。
- 连线（matching）可用 SVG 或 Canvas 画线；当前有内联 SVG，但没有连线状态框架。
- 移动端触摸/长按/滚动冲突需要专门处理；现有 `stage` 已处理部分。

## 16. 是否需要额外前端依赖

- 基本不需要：原生 JS/CSS/SVG/Canvas 已足够做拼图、拖拽、配对、排序。
- 不建议为这些引入 React/DnD 库；会增加包体、CSP/构建和样式冲突。
- 如做高质量音频/粒子，可评估 Web Audio/Canvas 现有能力，不引入大型动画库。
- 若必须用第三方拖拽库，应只在 `web/` 引入小体积、无框架依赖的库，并更新 CSP/版本；当前不建议。

## 17. 第四阶段需要提前预留的字段/事件

即使 Phase 4 不做游戏，AE/事件规范也应预留：

- `word_events`：`schema_version`, `event_id`（稳定内容 id）, `game_type`, `seed`, `resource_id`, `answer_hash`, `assist_level`, `item_count`, `client_version`。
- 资源表：`word_senses`, `word_chunks`, `word_relations`, `word_contexts.tokens/answer_hash/resource_version`。
- 事件类型：`word_attempt`、`word_game_attempt`、`context_feedback`、`ai_call`、`plan_view`（按需）。
- D1 聚合：每日/每能力/每游戏类型的 `ok/solo/help/guess/retry/duration`，避免 Phase 5 再改口径。
- 兼容：旧事件无这些字段时视为 `null/legacy`，不伪造。

## 18. 当前学习引擎是否需要先做架构调整

**需要，建议在 Phase 5 前完成以下最小调整**：

1. 把 `prompt4`/`compile5` 的“题面生成”和 `grade4`/`engine` 的“判分”抽成稳定的 `question spec ↔ submit` 契约；现在前端 `grade4` 先算 reason，服务端重算，边界分散。
2. 统一 `word_events` 为唯一事件源，停止用 `learning_batches` JSON 做新统计；补 `retry/event_id` 等字段。
3. 服务端生成 seed/answer hash，前端只渲染；禁止客户端直接决定 `solo`。
4. 引入资源 repository/validator（chunks/senses/relations/context tokens），按 `verified` 过滤。
5. 给游戏题定义“整题/逐项”评分策略，避免配对/排序虚增 n/solo。
6. 保持 `engine.js` 为唯一 FSRS/掌握入口，游戏只提交标准事件。
7. 前端拆出 `game/` 模块或独立脚本，避免继续扩大 `folio.js`/`app.js`；现有 `stage.js`/`scratch.js` 可复用。

## 19. 结论

- 当前可立即做：**单词拼图、字母拼图、中英配对**（用现有 word/meaning/info/pool；配对需限制为练习/非独立或整题判分）。
- 需要资源后可做：**词块补全、句子排序、智能干扰选项**；句子排序和干扰项必须先有 D1 结构化资源/validator，不能只靠前端临时生成。
- 不建议在 Phase 4 前直接开工六种玩法；先把事件规范、唯一答案/seed、服务端判分和资源表定下来，否则会把“游戏趣味”变成“虚假掌握”。
