# 拾页 8.4 · 数学交互升级（草稿对象编辑 + 数学键盘）

更新 `web/` 静态前端、`backend/` 判分归一化和 `api/_worker.js`；**不新增 SQL、不改表结构**，历史试卷、答案和学习记录保持原样。静态资源版本升到 `8400`。

## 草稿纸：对象级编辑

- 笔迹升级为对象模型 v2（`atlas.scratch.v2`）：每条笔迹/公式有独立 `id`、包围盒、`tx/ty/ts` 变换、分组与锁定标记；旧 v1 草稿在首次打开时一次性迁移，原 `k:'c'` 之前的笔迹按最终可见结果保留。
- 新增「选择」工具：点选、矩形框选、Shift 增减选、点击空白取消；只选中完整落入选区的对象。
- 整体拖动：拖动时用离屏缓存合成（不重影、不模糊），保留相对位置；缩放/平移后拖动距离仍准确；靠近视口边缘自动平移；Esc 中途取消恢复原位；一次拖动只记一条历史。
- 快捷键（草稿打开时生效）：Delete/Backspace、Ctrl/Cmd+C/V/D/A、方向键微移、Shift+方向键大步移动、Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z 重做。
- 选中浮动工具栏：复制、删除、墨色、组合/拆组、等比放大/缩小、锁定、编辑公式、填入答案；自动避让屏幕边缘。
- 新增「移动画布」工具与滚轮缩放；新增撤销/重做补丁栈（上限 60 条），清空、删除、分组、缩放均可撤销。
- 存图改为按对象顺序合成；公式对象通过 KaTeX + `foreignObject` 栅格化写入 PNG，失败时明确提示并回退为文本，不静默丢内容。

## 数学键盘

- 新增可拖动浮层 `web/js/scenes/mathpad.js`，顶部公式编辑区、左侧五类公式（常用/代数/函数/高数/符号）、右侧数字区、底部光标与占位符移动。
- 编辑内核使用 MathLive 0.111.4，**随仓库内置**（`web/vendor/mathlive/`），首次打开才动态加载，同源、可离线；加载失败时降级为 LaTeX 文本输入。
- 结构化输入：分数、乘方、负指数、任意次根、绝对值、括号、函数、极限、定积分、求和、偏导、希腊字母与集合符号；`#0/#?` 占位符支持顺序跳转、鼠标定位、退格与结构退出；有选区时平方自动加括号。
- 三个入口：填空空位旁 `ƒ`、草稿工具栏 `ƒ(x)`、双击草稿公式。
- 三种场景：填入答案（同步 `$LaTeX$` 预览，不触发交卷）、草稿插入（生成独立公式对象并自动选中）、草稿公式填入答案（单空直填/多空选择/覆盖-插入-取消）。
- 面板可拖动、固定、收起/展开、关闭；位置和尺寸写入 `localStorage['atlas.mathpad.v1']`；切题时保留未确认内容并解除旧目标；移动端改为底部抽屉，公式/数字分区切换。
- 面板按钮使用 `pointerdown` + `preventDefault`，不抢占 MathLive 光标与选区；结构校验覆盖空占位符、括号/花括号不平衡、指数或下标缺失、空分式。

## 判分兼容

- 新增 `backend/math/answer.js`：`basicNorm` 完整保留旧语义（首尾空格 + 大写转小写），`mathNorm` 追加 NFKC 全半角、Unicode 负号、上标数字、乘号、指数括号、`\frac`/`\sqrt`、冗余括号等确定性归一；`sameAnswer` 双层判定，**旧答案零回归**。
- 服务端填空判分改用 `sameAnswer`；`chosen` 仍保存用户原文，展示与审计不变。前端 `web/js/core/answer-norm.js` 为同源镜像，错题重练复用。
- 不做代数等价、不使用 `eval()`；`2*3` 与 `23` 保持不等，`(3x)^2` 与 `3x^2` 保持不等。
- 题目答案仍可用纯文本；新公式答案填写为 LaTeX 后由服务端归一化比对。

## 依赖与本地资源

- 新增 `web/vendor/mathlive/`（`mathlive.mjs` + KaTeX 字体，约 1.74 MB）。
- 新增 `web/vendor/katex/`（`katex.min.js` + `katex.min.css` + 字体，约 0.56 MB）；`libs()` 改为同源加载 KaTeX，Markdown-it / highlight.js 仍走 jsDelivr。
- 未引入构建步骤；新增静态文件均带 `?v=8400`，`sw.js` 缓存名升级为 `atlas-shell-v8400`。
- CSP 仅新增 `img-src 'self' blob: data:`，用于存图栅格化；`script-src` 未放宽。

## 部署

- 新增 `.github/workflows/publish-deploy-branches.yml`：推送到 `main` 后自动生成两个孤儿快照分支——`pages-web`（`web/` 全部文件）与 `pages-api`（编译后的 `_worker.js` + `index.html`）。
- Cloudflare Pages 的两个项目分别绑定 `pages-web` / `pages-api`，构建命令留空、输出目录 `/`；D1 与密钥仍在 Pages 设置中维护。
- 不再手工上传目录；部署分支由 Actions 强制覆盖，日常只需推送 `main`。`n- 同一工作流自动生成前后端 zip 并创建/更新 GitHub Release；说明由 `scripts/release-notes.mjs` 聚合上一个版本标签到当前提交的全部提交说明。详见 [docs/deploy-branches.md](docs/deploy-branches.md)。
## 测试

- Node：`npm run test:backend`（新增 `tests/math-normalize.mjs`、`tests/math-grading.mjs`）
- 浏览器：`python tests/scratch.py`、`python tests/mathpad.py`、`python tests/practice-ui.py`、`python tests/smoke-ui.py`
- 结果见 `verification/results-8.4.txt`；截图见 `verification/shots-8.4/`。

## 已知问题

1. `corrections` 重判触发器仍使用 SQL `lower(trim())`，不会应用 `mathNorm`；含 LaTeX 的新作答如需重判，结果可能与提交时不同。本次不改触发器，避免影响历史重判。
2. 存图时的公式栅格化在部分浏览器不会加载 SVG 内的外部字体，导出结果可能回退为系统衬线体；公式结构与内容正确，失败时会提示。
3. 橡皮仍是有序 `destination-out` 对象：移动/删除橡皮会影响其覆盖区域，属现有语义；未改为“删除笔迹”式真橡皮。
4. 手写公式识别、AI 逐行批注、自动解题、自由套索选择仍未实现。
5. `MATH-D002-R001`、`MATH-D005-R001` 不在仓库内，端到端测试使用同名本地 fixture 卷；生产环境只做只读打开验证，不提交正式记录。
6. 填空答案沿用每题每空 120 字符上限；极长或深度嵌套的公式可能超出该限制，需要在题库侧拆分或简化。
