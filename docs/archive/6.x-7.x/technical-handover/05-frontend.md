# 05 · 现有前端与 UI/UX 架构

> 状态：`[已实现]`/`[已测试]`/`[实现但未验证]`。截图来自本轮本地真实运行，测试数据为 fixture 生成，不是设计稿；见 `assets/`。

## 1. 页面清单与导航

前端是一个**单页应用状态机**，没有 History API/URL 路由。页面由 `page` 变量控制，刷新后回到连接/学习桌；`web/js/app.js:77-114` 的 `go(n)` 负责切换。

| `page` | 页面 | 主要实现 | 已实现功能 |
| ---: | --- | --- | --- |
| 登录前 | 连接学习数据 | `connect()` `app.js:29-40` | API URL + `sy1_` Token、验证、保存 IndexedDB、协议版本检查 |
| 0 | 学习桌/首页 | `dashboard()` `app.js:683-689` | 下一份试卷、本机草稿、最近交卷、学科文件夹、出卷便笺 |
| 1 | 试卷夹 | `papers()`/`paperCard()` `app.js:690-697,73-75` | 学科/状态筛选、试卷版本、开始/继续/再做、删除 |
| 2 | 答题记录 | `historyView()` `app.js:708-711` | 试卷记录、分数、用时、日期筛选 |
| 3 | 错题本 | `errors()` `app.js:725-733` | 按学科查看错误/猜测/不会/漏答，原卷定位 |
| 4 | 知识点 | `mastery()` `app.js:734-742` | 旧知识点统计、连过、分类、关联作答 |
| 5 | 学习统计 | `stats()` → `insights()` `web/js/pages/insights.js` | 学习轨迹/答题质量/词汇档案/知识点，7/28/90 天 |
| 6 | 学科档案 | `teaching()` `app.js:743-747` | 规则、进度、目标、旧复习任务；新建/编辑/删除学科 |
| 7 | 系统设置 | `settings()` `app.js:252-255` | 主题/答题模式、数据连接、语音、AI 接入、本机备份/手册 |
| 8 | 专注答题 | `exam()`/`repaint()` `app.js:759-810` | 逐题/整卷、题干/材料/选项朗读、标记、保存草稿、交卷 |
| 9 | 答题结果 | `result()` `app.js:781-792` | 分数、题目明细、答案/解析、重判/错题查看 |
| 10 | 记单词 | `wordDesk()` `app.js:935-1038`；`folio.js`/`night.js`/`stage.js`/`library.js`/`refine.js` | 新词汇夜航、发牌、九题型、结算、复习、自定路线、词库、短语 |
| 11 | 学习工具 | `studyTools()` `web/js/pages/studio.js:36-46` + `app.js:1039-1089` | 字母盘、音标图、自然拼读、朗读、听力/听写、录音、遮挡、一分钟白纸 |
| 12 | 学习日历 | `calendar()` `web/js/pages/calendar.js:27-35` | 月历、打卡/补签、考试计划、每日学习记录 |
| 静态 | AI 使用目录 | `web/ai/study-atlas/` | SKILL、references、HTTP/Cloudflare 插件说明 |
| 弹窗 | 词库/路线/短语/删除/密钥等 | `modal()` `app.js:217` + 各动作 | 对话框不是页面路由 |

导航：

- 桌面左侧 `indexRail` 顺序为 `[学习桌, 学习日历, 试卷夹, 答题记录, 错题本, 知识点, 记单词, 学习工具, 学习统计, 学科档案, 系统设置]`；`app.js:662-669`。
- 移动端底部 4 个主入口：学习桌、试卷夹、记单词、学习统计；其余通过“更多”弹层。
- 页面 8/9 不在侧栏，分别由试卷和交卷结果进入。
- 窄屏 `<=900px` 隐藏侧栏，使用底部 tabbar；`web/css/mobile.css`。

### 页面截图索引

| 场景 | 截图 |
| --- | --- |
| 学习桌 | `assets/01-dashboard.png` |
| 记单词首页 | `assets/02-word-home.png` |
| 初识发牌 | `assets/03-deal-front.png`、`04-deal-back.png` |
| 英选中/中选英 | `assets/05-meaning-en-zh.png`、`05-meaning-zh-en.png` |
| 拼写/回忆/听音/听写/语境/自然拼读 | `assets/05-spelling.png`、`05-recall.png`、`05-audio-word.png`、`05-audio-meaning.png`、`05-dictation.png`、`05-context.png`、`05-phonics.png` |
| 结算 | `assets/06-receipt.png` |
| 统计/日历 | `assets/07-stats.png`、`08-calendar.png` |
| 全局设置/AI 接入 | `assets/09-settings.png`、`10-settings-ai.png` |
| 移动端 | `assets/11-dashboard-mobile.png`、`12-word-home-mobile.png` |

### 关键界面（本地真实运行）

![学习桌](assets/01-dashboard.png)

![记单词首页](assets/02-word-home.png)

![初识卡牌](assets/03-deal-front.png)

![英选中](assets/05-meaning-en-zh.png)

![自然拼读](assets/05-phonics.png)

![学习结算](assets/06-receipt.png)

![学习统计](assets/07-stats.png)

![AI 接入设置](assets/10-settings-ai.png)

![移动端学习桌](assets/11-dashboard-mobile.png)

## 2. 各页面主要功能

### 学习桌

- 读取 `/home`：学科、试卷摘要、最近交卷、今日打卡、待完成；`app.js:43-48`。
- “下一份练习/继续答题”从 `H.papers` 和本机草稿 `drafts` 选择。
- 出卷便笺选择学科/方向/数量/范围，复制指令给外部 AI；不调用 AI 模型。
- “我的学科”文件夹进入试卷夹或学科档案。

### 试卷夹/答题/结果

- `start()` 使用 `navigator.locks` 防止同一试卷多标签作答；`app.js:143-159`。
- `D` 是草稿，`P` 是试卷；每 10 秒本机 IndexedDB 自动保存；`app.js:140-142`。
- 题目类型：single/multi/tf/fill；`web/js/practice/quiz.js` 另用于工具小测。
- `send()` 提交 `/attempt`，成功后进入结果页；`app.js:220-226`。
- `result()` 读 `/result`，支持按题定位、分数、重判/复测记录；结果页不是独立 URL。
- 考试计时是“有效时间”：`meter()` 只在页面可见/有活动且间隔合理时累计；`web/js/pages/studio.js:1-29`。

### 记单词

详见第 8 节；这是当前最复杂的页面。

### 学习工具/日历

- 工具页是 `toolShelf`，每个工具是弹窗或页面内工作台；`toolIndex` 8 项。
- `quiz.js` 负责听音选词/选义/听写等小测，结果通过 `keepResult` 暂存并 `flushStudy()` 调 `/training`；与 Phase 2 `word_ability` 不直接合并（旧训练工具）。
- 日历按月读取 `/calendar`，打卡写 `/mark`，考试计划写 `/plan`；不会修改学习事件。

## 3. 前端路由、状态与请求

### 路由

- 没有 `window.history`/hash 路由；`go(n)` 直接设置 `page` 并重新渲染 `#view`。
- `page` 不写入 URL；刷新后 `boot.js`/`app.js:421` 打开 IndexedDB，读连接配置，`home(null,true)`。
- `resumeDesk()` 用 `sessionStorage[deskKey]` 恢复上次页面/位置；`app.js:627-660`。
- 词汇回合另存 `localStorage[round3]`，比页面恢复更细；`library.js:2-28`。

### 状态

| 状态 | 作用域 | 内容 |
| --- | --- | --- |
| `H` | 内存 | `/home` 结果：subjects/papers/history/counts/meta/today |
| `cache` | 内存 | 按 URL 缓存 shelf/report/result/insights 等 |
| `drafts` | IndexedDB + 内存 | 试卷草稿/draft answers |
| `P`, `D` | 内存 | 当前试卷和当前答题草稿 |
| `token`, `base`, `prefix` | 内存/IndexedDB | Owner 连接 |
| `page`, `sub`, `filter`, `kind`, `query`, `day`, `leaf` | 内存 | 页面筛选/分页 |
| `round3` | localStorage | 新词汇完整回合（words/queue/events/lock/typed/text/newIds/session） |
| `round` | sessionStorage | 旧词汇回合兼容 |
| `atlas.audio6`/`atlas.scratch.v1`/`study.connection.v1`/`folioKey` 等 | localStorage/IndexedDB | 声音设置、草稿纸、连接、路线收藏/偏好 |

### 请求

`request()`（`app.js:20-26`）：

- `fetch(base+'/api/'+path)`，`Authorization: Bearer sy1_...`，`credentials:'omit'`，`redirect:'error'`，`referrerPolicy:'no-referrer'`，20 秒 `AbortSignal.timeout`。
- 响应必须是 JSON；`error` 或非 2xx 抛错；401 触发重新连接。
- 所有页面读同一个 API；没有客户端数据库/ORM。
- `api()` 不重试第三方网络错误；只把异常交给 `run()`/toast。

## 4. 组件复用体系

没有组件框架，使用字符串模板函数：

- `E()` → HTML 转义；`btn()` → `data-a` 动作按钮；`card()`/`row()`/`split()`/`tag()`/`bar()`/`empty()`/`choose()`/`serial()`/`stampLabel()`；`app.js:5-6,660-661`。
- `icon()` 是内联 SVG；`logo`/`brand`/`mark`/`motif`/`folder`/`paperCard`/`recall` 等是局部模板。
- `web/js/learning/folio.js` 复用 `scene()`/`table4()`/`paper4()`/`diff4()`/`ability4()`，把语言学习场景集中在少量函数；`night.js` 复用 `compile5()` 生成所有路线。
- 复用是**函数级**，不是组件级；状态通过全局变量/闭包和模板参数传递，缺少 props/事件边界。`app.js` 95KB 是主要维护风险。

## 5. 主题、颜色、字体、间距、圆角、阴影、动画

### 主题

- 两套主题：`html` 默认暖纸色、`html.dark` 暗色；`web/css/style.css:13-14` 覆盖早期蓝灰变量。
- 关键 token：
  - `--bg` 纸色、`--card` 纸白、`--ink` 墨色、`--soft` 次要文字、`--line` 分隔线、`--accent` 朱红、`--btn` 黑、`--tint` 浅橙、`--slip` 便签黄、`--hot` 高亮橙红、`--grid` 点阵。
  - 早期 token（`style.css:1-2`）仍有蓝/金/玫瑰/紫，部分页面沿用；词模块自己使用夜间深绿/橙色渐变（`night.css`）。
- 字体：正文 `PingFang SC/Microsoft YaHei/system-ui`；标题常用 Georgia；等宽 `ui-monospace`；`style.css:15` 与 `night.css`。
- 圆角：全局控件约 7px，卡片 12–22px，文件夹有异形 `clip-path`；设置面板 15px。
- 间距：`gap 8–24px`，页面 `--edge: clamp(16px,2.5vw,54px)`，侧栏宽度 190px/220px。
- 阴影：纸张用 1–3 层细阴影，文件夹用底部实体阴影；夜间卡片用金色边框/双层阴影。
- 动效：CSS keyframes（splash 翻书、纸张、粒子、页面淡入、风扇/卡牌）；JS 只在发牌/结算/Canvas 需要时 `requestAnimationFrame`。

### 主题切换

- `theme()` 读 `localStorage.theme`：`light`/`dark`/`auto`；`app.js:9-10`。
- 设置页三个预览卡；`app.js:238-255`。
- `boot.js` 在首屏先应用主题，避免闪烁。

## 6. 桌面/移动/分辨率适配

| 断点 | 主要变化 |
| --- | --- |
| `<=1160px` | `app.js:666` 可自动收起侧栏（`desk.nav`） |
| `<=1100/1020px` | 卡片/练习列缩小；`style.css:10,27` |
| `<=900px` | 隐藏 indexRail，底部 tabbar；`mobile.css` |
| `<=850px` | 侧栏静态/隐藏，登录卡单列，考试 layout 改为纵向；`style.css:11,28` |
| `<=700px` | 双列文件夹、单列桌面、题目 padding 缩小；`style.css:29` |
| `<=560px` | 卡片/标题/按钮更小；工具/设置单列 |
| 移动端安全区 | `env(safe-area-inset-*)`、`--tabbar`；底部 tabbar |

- 词模块发牌有专门的 pointer/fan 交互，鼠标悬停放大卡牌，触摸端用固定抬起卡；`stage.js:1-200`。
- 录屏/语音使用 Web Speech API，无桌面专属依赖。
- 真实移动截图：`11-dashboard-mobile.png`、`12-word-home-mobile.png`。

## 7. 全局弹窗、通知、加载、错误、空状态

| 类型 | 实现 |
| --- | --- |
| 弹窗 | HTML `<dialog>` + `modal()`；`app.js:217`；关闭 `/close`；`dialog[open]` 阻止快捷键 |
| Toast | `#toast` 固定底部；`toast()` 4.2s；`app.js:8` |
| 加载 | `.inline-wait`、`.workspace.loading`、`sync6`、`#splash`；`boot.js` 24s timeout |
| 错误 | `run()` catch → toast；页面加载失败 → 卡片 + 重新加载；`go()` 12s timeout |
| 空状态 | `empty()` 统一图标+文字；词库/记录/错误页 |
| 连接错误 | `connect()` 显示 hint；401 重新弹连接；`/api` 协议版本不匹配 |
| 确认 | `modal()` + danger class；Token 轮换、删词/删卷/删学科 |

- 没有全局通知中心/后台任务 API；所有提示是当前页面生命周期。
- `dialog` 是单例，多个流程不能同时打开；`app.js:217`。

## 8. Canvas、SVG、WebGL、CSS 动画、动画库

| 技术 | 使用 |
| --- | --- |
| 内联 SVG | 图标、logo、文件夹 motif、splash 翻书、发牌卡牌、主题预览 |
| Canvas 2D | `web/js/scenes/scratch.js` 草稿纸（笔迹、橡皮、撤销、导出 PNG） |
| CSS 动画 | 首屏、卡牌散开/聚拢、纸张、粒子、按钮、列表 |
| Web Audio | `stage.js:burst5` 用 `AudioContext` 合成短音效；`web/audio/` 74 个 MP3 |
| Web Speech | `web/js/core/media.js` 语音合成；录音/跟读使用 Web Audio/MediaRecorder（见 `media.js`） |
| WebGL | **未使用** |
| 动画库 | **未使用**（无 GSAP/Framer Motion/Three.js） |

## 9. 统一音效/动画管理

- 音效：`voice6` 设置（`refine.js`），`loadSounds()` 动态加载 `sounds.js`，`sound/pronounce` 统一停止/播放；`burst5` 合成音效；`localStorage['atlas.audio6']`。
- 动画：没有统一动画控制器；各场景 CSS + `prefers-reduced-motion` 判断；`stage.js` 的发牌有局部状态机；`splash` 有独立开屏时序。
- 结论：有统一**声音入口**，没有统一**场景/动画生命周期**；离开页面时依赖 `stopSound()`/`releaseTool()`/`stop()` 手工清理。

## 10. 性能瓶颈与重复代码

1. `web/js/app.js` 95KB 单文件、全局函数/变量；首屏要解析整个 app，且所有页面共享。
2. `web/css/style.css` 58KB + `web/css/learning/night.css` 19KB + `web/css/learning/folio.css` 17KB；多套变量和几百个选择器，未按路由拆分。
3. `pool5()` 会分页读取全部词（`words?bulk=1`，100/页），自定义路线/候选干扰项在浏览器内存中处理；词库 3000+ 时仍有明显成本。
4. `candidates()` 对每个题遍历 pool 并按释义/POS 过滤；不是向量搜索，质量/性能都受限。
5. `learning_batches` JSON / `word_events` 双写；前端 `word_book`/`home` 一次取许多字段。
6. 多套旧/新渲染并存（`practiceCard` 旧、`scene` 新；`oldTools` 新工具页内嵌）；旧 CSS/HTML 仍加载。
7. `index.html` 预加载 `style.css?v=55`，`boot.js` 又加载 `style.css?v=54`，同一文件不同查询串，增加一次请求/缓存重复；属于资源版本债务。
8. `index.html` 的脚本版本号与文件内容不总有对应；修改前端时必须手工更新多处 `?v=`。
9. 统计/日历在浏览器里重复计算日序列、聚合；Phase 4 应把重计算移到服务端/缓存。
10. 页面模板全量 `innerHTML` 替换，大列表没有虚拟滚动；词库/错题多时会产生一次性 DOM 成本。

## 11. 记单词完整流程（从首页到结束）

### 11.1 入口与路线

1. 侧栏 `nav:10` → `wordDesk()`（`app.js:935`）。
2. `wordDesk()` `readRound()`：
   - 若存在新回合 `r.folio && !paused` → `scene(r)`；
   - 若存在旧回合并未暂停 → `practiceCard(r)`（旧压缩包/旧本地回合）；
   - 否则 `folioHome()`。
3. `folioHome()`（`folio.js:10`）在非浏览态调用 `home5()`（`night.js:24`）。
4. 首页按钮：
   - `wcStart` 在动作分发中被映射到 `folioAction('fxStart')`（`app.js:315`），不是旧 `wordAction`。
   - `nxPlan` → `begin4('plan')` → `/study/plan` → `compilePlan5()`。
   - `nxRoute` → `configure5()` → `render5()` 三步路线向导 → `fromPool5()`/`compile5()`。
   - `fxPlan` 同样进入路线向导；`fxLibrary` 进入 `library5` 词库。
5. `smart6()`（`refine.js:97`）用于“开始新词学习”：读取 `/folio?mode=fresh`，按今日剩余目标截取，`compile5` 生成回合；如果没新词，则选已学词的 due/weak/errors 复习。

### 11.2 发牌（初识）

- `compile5()`（`night.js:136`）如果没有 `seen` 词，设置 `newIds`、`phase='deal'`。
- `deal4()`（`stage.js:10`）每批 8 张；`fxFlip:i` 记录一次 `初识` 事件（`log4`），并朗读；`fxHand` 翻批；`fxCollect` 要求所有新词看过。
- `fxCollect` → `gather51()` 动画 → `phase='test'`，队列开始。
- 初识事件的 `kind='初识'`、ability 为空；服务端将其记为 `first_exposure`，不创建能力行，只标 `met/seen`。

### 11.3 题型场景

`prompt4()`（`folio.js:38`）根据 `kind`/`state`/词条资料生成题：

| 场景 | `prompt4`/`scene` 行为 | 评分输入 | 映射能力 |
| --- | --- | --- | --- |
| 英选中 | 4 张释义卡；`reverse=false` | 选中项 `word` | `meaning_en_zh` |
| 中选英 | 4 张单词卡；`reverse=true` | 选中项 `word` | `meaning_zh_en` |
| 拼写 | `mask` 挖空（30/36/50/56/68% 分档），字母输入 | 完整词由 `mask` 字母拼接 | `spelling` |
| 独立回忆 | 只给中文，`typewriter5` 输入 | 输入词 | `recall` |
| 听音选词 | 收音机，先播放；4 词卡 | 选中项 `word` | `audio_word` |
| 听音选义 | 收音机，先播放；4 释义卡 | 选中项 `word` | `audio_meaning` |
| 听写 | 收音机 + 输入纸 | 输入词 | `dictation` |
| 句中词义 | 使用 `w.example` 中含目标词的句子 + 4 释义卡 | 选中项 `word` | `context` |
| 自然拼读 | 按 `info.parts` 的音素卡；`lesson()` 校验 parts 与 word/ipa 一致 | 音素标签 | `phonics` |

- 选项不足时 `prompt4` 会删除 `opts` 并把 `kind` 改成 `独立回忆`/`听写`（`simple`），UI 自动落到输入；这是浏览器基线失败的原因之一。
- `scene()` `r.phase==='deal'` 发牌；`receipt` 结算；其余渲染题面。
- `table4` 的 4 张卡、`paper4` 的字模/收音机是同一题型的视觉复用。
- `fxTool` 打开工具并把 `q.help=true`；`fxGuess` 切换猜的；`fxSkip/fxUnknown` 搁置/不会；`fxFix` 生成 retry 题；`fxNext` 下一题。
- `grade4()`（`folio.js:136`）即时 diff、音素/选项状态，写入本地 `r.events`；`sync4()` 每 180 事件/结束时提交 `/folio`。
- 服务端返回 reasons 后，`sync4` 覆盖本地 `e.reason/e.solo`；前端不自行决定最终 solo。

### 11.4 结算与下一轮

`receipt4()`（`stage.js:20`）显示：

- 新词/复习/用时、逐能力正确/独立、猜测/提示/搁置、待强化、新增达标、下次复习时间。
- 按钮：
  - `fxPass`：以本轮词新开 studied 回合（新一轮复测）。
  - `nxAgain`：只强化本轮词；`nxHistory`：结合历史词。
  - `fxWeak`：只练本轮真实薄弱事件。
  - `fxDone`：结束；`fxBook`：返回词库。
- `fxPass`/`nxAgain`/`nxHistory` 通过 `compile5` 用 `studied`/`自适应` 重新生成，不直接修改 FSRS。
- `r.passed` 从服务端返回的 state 中找新达到 `streak>=2` 的能力，用于“新增达标”。

### 11.5 暂停/刷新/退出

见 03 第 13 节；关键文件：`library.js:2-28`（保存/读取/多标签）、`folio.js:179-236`（同步/恢复/冲突）、`app.js:627`（页面恢复）。

### 11.6 旧版场景与替代关系

| 场景 | 状态 |
| --- | --- |
| 旧 `practiceCard`（看卡→补全→独立默写→间隔复测，五级 ladder） | **仍保留**，只在本地存在旧 `round`（非 `round3`）时使用；`wcStart` 已被映射到新 `fxStart`，正常首页不会进入旧 ladder |
| 旧 `/practice` API | **仍保留**兼容镜像，写 `learning_batches`/`word_ability.spelling` 旧记录；不等于 Phase 2 完整引擎 |
| 旧词库 `wordDesk` 顶部数据 | 词库列表现在由 `library5` 呈现；`wordDesk` 仍取 `/words` 旧摘要/分页做数据源 |
| 新夜航/发牌/九题型/结算 | **主流程**（`folio.js`/`night.js`/`stage.js`） |
| 旧学习工具/听力小测 | **仍在使用**，`studyTools`/`quiz.js`；写旧训练记录，不进入新能力表（听写等小测本身可练，但不走 `engine.js` 的 Phase 2 更新） |
| 旧试卷/答题/知识点 | **仍在使用**，与词汇新引擎独立 |
| 旧 `oldTools` 遮挡/一分钟白纸 | `app.js:1039-1089`，工具页内嵌的临时练习，不上传不保存 |

### 11.7 关键源文件

| 文件 | 职责 |
| --- | --- |
| `web/js/app.js` | 外壳/页面/旧试卷/词库入口/动作分发/会话 |
| `web/js/learning/night.js` | 首页、路线向导、`compile5`、`compilePlan5`、`smart6` 入口 |
| `web/js/learning/folio.js` | 回合场景、题型 prompt、评分/日志/同步/发牌动作 |
| `web/js/learning/stage.js` | `deal4`/`scene` 顶部/结算/音效粒子/卡牌 fan |
| `web/js/learning/library.js` | 回合保存/恢复/词库/短语/批量/旧 ladder |
| `web/js/pages/refine.js` | 音色/朗读/智能开始/录音 |
| `web/js/core/sounds.js` | 教学词典、音素/词形资料 |
| `web/js/practice/quiz.js` | 工具小测 |
| `web/css/style.css`、`web/css/mobile.css`、`web/css/learning/folio.css`/`night.css` | 布局/主题/响应式 |
