# 拾页英语模块开发移交文档

**移交版本：11.0.0-alpha.1 基础上继续开发**  
**移交日期：2026-12-30**  
**项目目录：`E:/GitHub/study-atlas`**

> 本文面向下一位开发者。它记录的是当前工作树中的实际实现和验证边界，不把“接口存在”或“模拟通过”当作生产功能完成。

## 1. 产品目标与已确认决定

目标是将英语模块升级为：

> 多邻国的课程组织与交互体验 + 熊猫在学的自然拼读体系 + GPT/ChatGPT 的个性化教学 + DeepSeek 的课程/故事编排 + 拾页自身的学习记录和专升本考试体系。

已确认的产品口径：

- 每日新词默认 **10 个**，现有设置可调整 0～100；0 表示只复习。
- 整体保留拾页 Matsu 主题风格，学习界面可以重新设计。
- 场景不是完整背景图，而是“人物、物品、对话和题型插件”的组合模板。
- 所有场景/玩法应插件化，AI 只能组合登记过的模板、插件和素材。
- 未经教师确认的知识只能用于引导，不能用于正式独立掌握计分。
- AI 采用现有预算；无预算、超时或失败时必须回退基础学习。
- 仅本地开发与测试；不要擅自部署、迁移线上 D1、推送或正式发布。

完整权威规格见：

- `需求规格.md`
- `拾页英语需求与进度.md`
- `docs/english-development-plan.md`

## 2. 当前完成内容

### 2.1 计划和学习同步

已完成第一批基础接入：

- `web/js/learning/bridge.js` 从 `study/plan` 读取真实计划词条。
- 词条携带 `id`、`rev`、`base`，用于正式学习回写和冲突保护。
- 周日和零目标规则在计划桥接入口过滤新词。
- `web/lesson/lesson.js` 完成一轮后生成正式学习事件。
- 事件通过已有 `folio` 接口进入 `word_events`、`word_ability` 等正式学习系统。
- 同步失败时保存 `atlas.cafe.pending.<account>` 本地待同步记录，重新打开播放器时尝试重传。
- 正式同步成功后结算学习日奖励。

注意：真实 D1、多设备、断网重传和正式账号仍需真实环境验收。

### 2.2 插件协议

新增：

- `backend/learning/plugins.js`
- `web/lesson/plugins.js`

当前登记的基础插件包括：

- `image`：看图选词
- `meaning`：词义选择
- `listen`：听音选词
- `tiles`：词块重组
- `gap`：首字母补全
- `sound`：音标选择
- `parts`：逐音拼读
- `talk`：情景对话

插件描述包含版本、能力、输入字段、提示和回退信息。AI 不能提交任意组件或脚本。

### 2.3 确定性课程

新增：

- `backend/learning/course.js`
- `lesson/course` 接口
- `tests/course-planner.mjs`

确定性课程是 AI 不可用时的基础回退，不依赖付费调用。它根据已确认词条、薄弱记录和注册插件生成可执行步骤。

### 2.4 知识白名单

新增数据库表：

- `lesson_knowledge`

迁移文件：

- `database/upgrade-11.1-lesson-knowledge.sql`

规则：

- `verified` 知识可以进入正式考查范围；
- `guided` 知识可以展示和引导，但不能据此判定独立掌握；
- `retired` 知识不再参与课程。

相关接口：

- `GET/POST lesson/knowledge`

### 2.5 自然拼读数据基础

新增数据库表：

- `phonics_patterns`

支持字段：规律、音素、标签、示例词、口型说明、音频和审核状态。

相关接口：

- `GET/POST lesson/phonics`

只有 `verified` 的拼读规律会被课程接口返回。当前还不是完整的自由拼读教室。

### 2.6 故事和场景模板

新增：

- `backend/learning/scenes.js`
- `lesson/scenes` 接口
- `lesson/scene-plan` 确定性场景回退接口
- `scene` AI 任务
- `tests/scene-planner.mjs`

当前场景模板包括：

- `word-picture`：单词选图
- `audio-choice`：听音选词
- `translation-cards`：句子翻译
- `dialogue`：情景对话
- `story-node`：互动故事节点
- `phonics-lab`：自然拼读
- `review-result`：学习结算

场景计划只能是结构化 JSON，后端会检查：

- 模板是否登记；
- 插件是否属于模板；
- 词汇是否来自服务端真实词库；
- 素材是否来自允许的 SVG；
- 是否出现脚本、HTML、SQL、URL 或危险事件属性；
- 节点数量和数据大小是否超限。

前端 `web/lesson/lesson.js` 已能把部分模板转换为现有播放器步骤；`story-node` 支持对话、理解题、受限分支状态和近期词汇回收。

### 2.7 场景目录

新增数据库表：

- `lesson_catalog`

可登记 `plugin` 或 `scene`，包含：

- id
- kind
- version
- label
- definition
- enabled

相关接口：

- `GET/POST lesson/catalog`

AI 场景请求现在由服务端读取当前启用的目录、词汇和素材，不能信任客户端传入的模板/插件清单。最终场景校验也会再次使用当前启用目录。

### 2.8 成长、奖励和成就

新增数据库表：

- `learning_rewards`
- `learner_streak`

相关接口：

- `GET/POST lesson/rewards`

已有：

- 连续学习天数；
- 最佳连续天数；
- 累计学习日；
- XP；
- 第一步、十词启程、连续一周、百题磨练、独立回忆等成就计算；
- 互动播放器中的学习成长弹窗。

奖励按 `day + kind + source` 去重。

### 2.9 SVG 素材接口

已有素材表和脚本：

- `lesson_svg`
- `database/lesson-assets.sql`
- `scripts/lesson-assets.mjs`

新增/完善：

- `GET/POST lesson/assets`
- 素材名校验；
- SVG 长度限制；
- 禁止 `<script>`、事件属性、`javascript:` 和 `<foreignObject>`；
- 素材版本递增；
- 前端仍保留内置 SVG 回退。

### 2.10 主站设置中的目录管理

场景目录管理已放入现有 React 设置页：

- `ui/settings/lesson-catalog.tsx`
- `ui/settings/preferences.tsx`
- `web/js/pages/settings.js`

重要架构要求：

- 目录 UI 使用 React + TypeScript；
- 不在 React 组件里直接写裸 `fetch('/api/...')`；
- 通过现有 `web/js/app.js` 的 `api()` 使用已保存 API 地址和 `sy1_` Token；
- `settings.js` 只提供 `catalogRefresh` 和 `catalogToggle` 回调；
- 旧式 `data-a="catalogToggle"` 目录交互已经移除。

`web/lesson` 仍是现有独立 iframe 播放器，保留原生 JS 是当前架构的一部分，不要把它和主站设置 UI 混为一谈。

## 3. AI 缓存策略

已修改：

- `backend/ai/service.js`
- `backend/ai/story.js`
- `backend/ai/tasks.js`

缓存原则：

- 故事缓存键不再包含随机 `round`；
- 使用稳定递归序列化，避免对象键顺序影响缓存；
- 缓存键包含任务、提供商、模型、任务版本和实际内容；
- 场景输入由服务端重新查询，包含活动目录、真实词汇和允许素材；
- 相同学习上下文尽量命中相同缓存；
- AI 结果有现有 TTL 和最大缓存条数限制；
- 无预算或失败走确定性课程；
- 不提高现有预算。

后续开发不要把 `crypto.randomUUID()`、当前时间或随机轮次加入内容缓存输入，除非确实需要生成全新内容。若需要用户主动“重新生成”，应显式加入版本/重生成序号，并明确这是一次新费用调用。

## 4. 关键文件索引

```text
需求规格.md
拾页英语需求与进度.md
docs/english-development-plan.md
docs/english-release-readiness.md

aPI/backend:
backend/app.js
backend/ai/service.js
backend/ai/tasks.js
backend/ai/story.js
backend/learning/abilities.js
backend/learning/course.js
backend/learning/plugins.js
backend/learning/scenes.js

主站 React:
ui/index.tsx
ui/settings/preferences.tsx
ui/settings/lesson-catalog.tsx

旧主站桥接:
web/js/app.js
web/js/pages/settings.js
web/js/learning/bridge.js

独立播放器:
web/lesson/index.html
web/lesson/lesson.js
web/lesson/plugins.js
web/lesson/art.js
web/lesson/lesson.css

数据库:
database/init.sql
database/upgrade-11.1-lesson-knowledge.sql
database/lesson-assets.sql

测试:
tests/course-planner.mjs
tests/phonics-contract.mjs
tests/scene-planner.mjs
tests/catalog-contract.mjs
tests/ai.mjs
tests/learning.mjs
```

## 5. 验证命令

当前已多次通过：

```bash
npm ci --include=dev
npm run build
node tests/course-planner.mjs
node tests/phonics-contract.mjs
node tests/scene-planner.mjs
node tests/catalog-contract.mjs
npm test
```

首次 `npm ci` 未包含开发依赖时，`tsc` 不存在导致构建失败；使用 `npm ci --include=dev` 后通过。不要把这次环境问题误判为业务失败。

构建会生成/更新 `dist` 和 `api/_worker.js`。检查源码改动时注意这两个生成/编译结果的工作区变化。

## 6. 尚未完成事项

### 本地代码仍需继续

- 场景目录设置目前主要支持启用/停用；还没有完整的定义编辑器、素材审核界面、课程预览和 AI 调试面板。
- 全部需求中的基础题型尚未逐项接入新播放器：双向翻译、自由挖空、默写、听写、跟读录音对比、综合测验和专升本迁移练习等仍需补齐。
- 自然拼读自由教室、全词库自动规律检索、同音异拼、易混音辨析、口型示范和音频逐项审核仍需建设。
- 角色多状态动画、收藏、伙伴成长、补签和完整徽章体系仍需扩展。
- GPT/教师读取薄弱点并调整次日教学的正式输出接口仍需完善。
- 跨课程知识复用、课程主题、先修关系和完整教学阶段判断仍需加强。

### 必须在真实环境验收

- 真实 DeepSeek 从选词、缓存、预算、生成、播放到回到原轮次；
- AI 超时、无预算、无效响应、重复请求和手动重新生成费用；
- 线上 D1 备份后执行迁移并验证回滚；
- iOS Safari、Android Chrome 和桌面浏览器真机验收；
- 断网重传、双设备续学、重复提交、跨零点和周日规则；
- 其他学科、旧英语入口、试卷和错题正式回归；
- 正式发布前的部署分支、环境变量、权限和回滚验证。

## 7. 下一位开发者建议顺序

1. 先运行完整验证命令，确认环境和基线。
2. 检查 `git diff`，确认不要提交 `.pi/`、`nul` 等临时文件。
3. 为 `lesson_catalog` 增加定义编辑、预览和安全审核 UI，但必须继续使用 React 设置页和现有 `api()` 回调。
4. 增加场景计划的集成测试：目录禁用、服务端词汇过滤、素材过滤、AI 无预算回退、重复输入缓存命中。
5. 把 `web/lesson` 逐步拆出更多可测试的纯函数；不要在没有迁移计划的情况下把整个 iframe 播放器重写成另一套框架。
6. 完成自然拼读和基础题型，再接入正式能力事件。
7. 最后进行真实 D1、真实 DeepSeek、真机和旧模块回归。

## 8. 当前发布判断

当前状态：**本地核心架构和场景 AI 拼接基础已完成，自动化构建/测试通过；尚未达到正式发布条件。**

禁止以下不严谨表述：

- “已经完成全部英语平台”；
- “已经通过真实 DeepSeek 验收”；
- “已经完成线上 D1 迁移”；
- “已经完成手机真机验收”。

发布前以 `docs/english-release-readiness.md` 的未验收清单为准，并等待需求方明确确认。
