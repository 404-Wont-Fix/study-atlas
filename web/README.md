# 拾页 · Study Atlas

自托管的个人练习与复盘工具：**AI 出卷，你在网页里安静作答，AI 再对着真实记录讲解**。试卷、作答和成绩全部存放在你自己的 Cloudflare D1，网页只负责答题，API 只是一层受 Token 保护的数据网关。

- 在线实例：<https://study.tianjiaji.top>
- AI 使用目录：<https://study.tianjiaji.top/ai/>
- 开源协议：MIT（全文见仓库根目录 `LICENSE`）

## 它解决什么问题

把题目丢给 AI，讲解往往「很像」，但 AI 并没有真正看过你的错题；用现成的刷题 App，题库、判分和统计又都在别人的服务器上。拾页把两件事拆开：

- **命题和讲解交给 AI**，通过你已授权的 Cloudflare 连接读写 D1；
- **判分、记录、统计交给自己的数据库**，AI 看到的永远是正式提交过的真实作答。

适合一个人长期用：没有账号体系，没有多人协作，只有一枚属于你的 Token。

## 组成部分

| 部分 | 部署位置 | 职责 | 数据在哪 |
| --- | --- | --- | --- |
| `web/` 学习桌 | Cloudflare Pages（纯静态） | 选卷、作答、草稿、结果与统计 | 浏览器 IndexedDB 只存连接信息、试卷缓存和未交卷草稿 |
| `api/` 数据网关 | Cloudflare Pages（`_worker.js`） | 校验 Token、限流、读写 D1 | 不落盘，只做转发 |
| `web/ai/` 指引 | 同上静态托管 | 告诉 GPT 如何读进度、发卷、复盘 | — |
| `database/` | 你的 D1 | 学科、试卷、作答、知识点、任务、审计 | 唯一事实来源 |

没有构建步骤，没有 npm 依赖：前端是原生 JS，后端是单个 Pages Function 文件。

## 一次完整的使用循环

1. **出卷**：在学习桌的「出卷便笺」里选学科、方向、套数和题量，复制生成的指令，粘贴到已授权 Cloudflare 的 ChatGPT 对话。AI 读 `SKILL.md`，按 publish 流程把试卷写入 D1 并读回校验，只回复卷号、标题、题量和发布状态。
2. **作答**：刷新学习桌打开试卷。做题时可以标「有印象，是猜的」或「这道题我不会」，也可以给题目加星待检查。支持逐题和整卷两种模式，草稿每 10 秒及每次操作后自动存到本机，同一份试卷只能在一个标签页作答。
3. **交卷**：服务端按题库标准答案判分并记录用时，结果页把每题归入正常答对、正常答错、猜对、猜错、主动不会、漏答六类。
4. **复盘与复测**：把提交 ID 或卷号交给 GPT，让它按 review 读取真实作答并讲解；需要下一轮时再让它按 publish 出卷。分析不会写回数据库，也不会改动原始作答。

## 功能一览

| 页面 | 作用 |
| --- | --- |
| 学习桌 | 学科文件夹、待答试卷、出卷便笺、最近交卷与复习任务 |
| 试卷夹 | 按标题、状态、类型筛选已发布的试卷，开始或继续作答 |
| 答题记录 | 按日期和关键词查历史交卷，进入某次结果 |
| 错题本 | 失分题、猜对、猜错、主动不会、漏答，按知识点筛选，展开答案与解析 |
| 知识点 | 按标签汇总正确、失分、猜测与不会次数，显示学习状态 |
| 学习统计 | 交卷次数、总题次、正确率、学习时长，最近 12 次得分率、学科表现、薄弱知识点 |
| 教学档案 | 各学科的教学规范、学习进度与待复测任务 |
| 设置 | 主题、默认答题方式、数据连接、本机缓存与草稿、导出学习记录 |

## 开始使用

1. 打开[学习桌](https://study.tianjiaji.top)。
2. API 根地址填 `https://api-study.tianjiaji.top`。只填根地址，**不要追加 `/api`**，也不要填 Cloudflare 账户令牌。
3. 应用 Token 以 `sy1_` 开头、共 68 位，由部署者生成并提供给你。
4. 验证通过后，地址和 Token 保存在当前浏览器的 IndexedDB 里，下次自动连接。换浏览器、换域名或清理站点数据后需要重新填写。

首次进入没有试卷是正常的：先用下面的方式让 AI 发一份。

## 在 GPT 中使用

1. 在 ChatGPT 里启用 Cloudflare 连接器，并授权到拥有 `study-atlas` 数据库的账号。
2. 让 AI 先读 <https://study.tianjiaji.top/ai/study-atlas/SKILL.md>，它会按任务只打开需要的 references。
3. 出卷时可以把这段直接发过去（学习桌「出卷便笺」复制的就是同类指令）：

> 请按需读取 https://study.tianjiaji.top/ai/study-atlas/SKILL.md ，使用 Cloudflare 连接正式 D1 `study-atlas`，先执行 `SELECT * FROM system_meta`，再按需读取 `ai_help` 的 context 和 publish。读取该学科的真实进度、教学规则及必要的待复习记录，出 1 套综合复习卷，每套 10 道客观题。按协议批量发布并读回核验，只回复卷号、标题、题量和发布状态，不在聊天里展示试题或答案。

4. 复盘时提供提交 ID 或卷号，要求读取真实记录后讲解。

阅读公开说明不等于获得数据权限：没有 D1 授权时，AI 应该直接说明缺口，而不是编造成绩。

## 从 GitHub 自行部署

前提：Cloudflare 账号、一个 GitHub 仓库（或直接把目录上传到 Pages）、可选的域名。前端无需绑定数据库，只有 API 需要 D1。

> 这里沿用 Pages + Pages Functions 的既有方式。如果是全新的 Cloudflare 静态站点项目，官方现在更推荐 Workers + 静态资源，接线思路相同。

### 1. 准备仓库

- 保留 `web`、`api`、`database` 三个目录，根目录保持不变。
- 全局搜索并替换 `tianjiaji.top` 和 `pages.dev`，重点检查 `web/app.js` 第 2 行的 `standard`、`web/ai/study-atlas/SKILL.md`、`web/ai/study-atlas/references/api.md` 和 `web/llms.txt`。
- 修改数据库名时，同步修改 AI 指引里出现的库名。
- 不要把私人 Token 提交进仓库。`.gitignore` 已排除 `.env*`、`.dev.vars*`、`.wrangler/` 和本地 sqlite 文件。

### 2. 创建并初始化 D1

安装 Wrangler 并登录后，在仓库根目录执行：

```sh
npx wrangler login
npx wrangler d1 create study-atlas
npx wrangler d1 execute study-atlas --remote --file=database/init.sql
```

`init.sql` 建好表、视图、发布校验触发器和 4 个示例学科（英语、数据结构、高等数学、计算机基础），不包含个人试卷和答题记录。库里已有数据时先导出备份，再跳过初始化。

### 3. 部署后端（API）

新建 Pages 项目并连接仓库：

- 根目录：仓库根
- 框架预设：无
- 构建命令：留空
- 输出目录：`api`
- 入口使用高级模式的 `_worker.js`
- 生产环境添加 D1 绑定，变量名 `DB`，选择上一步创建的库

### 4. 配置环境变量

| 变量 | 类型 | 说明 |
| --- | --- | --- |
| `DB` | D1 绑定 | 必须指向自己的 `study-atlas` 库 |
| `ORIGIN` | 明文 | 允许的前端完整来源，逗号分隔，例如 `https://study.example.com,https://my-web.pages.dev`，末尾不加斜线 |
| `TOKEN` | 加密变量 | `sy1_` 加 64 位十六进制，只在你自己的设备上生成 |

```sh
node -e "console.log('sy1_'+require('node:crypto').randomBytes(32).toString('hex'))"
```

保存后重新部署。预览环境不要绑定生产库和生产凭证。

### 5. 部署前端（Web）

再建一个 Pages 项目连接同一仓库，输出目录填 `web`，其余构建选项相同。前端不需要数据库绑定，也不需要 Token。分别绑定域名，或直接用 `*.pages.dev` 地址。

### 6. 验证

1. 访问后端 `/api/health`，应返回 `{"service":"study-atlas-api",...}`。
2. 打开前端，填入后端根地址和新生成的 Token，能看到学科列表即连接成功。
3. 授予 GPT Cloudflare 权限，按 `web/ai/study-atlas/references/publish.md` 发布第一份试卷。
4. 刷新学习桌，确认试卷出现，完成一次交卷和复盘。

## 项目结构

```
study-atlas/
├─ web/                      学习桌前端，静态托管
│  ├─ index.html             首屏与开启动画
│  ├─ app.js                 全部界面逻辑
│  ├─ style.css
│  ├─ _headers               安全响应头
│  ├─ README.md              由站点 /README.md 提供的同文文档
│  ├─ schema.json            试卷 JSON Schema
│  ├─ sample.json            可直接提交的示例批次
│  ├─ llms.txt               AI 入口索引
│  └─ ai/                    GPT 使用说明与 references
├─ api/
│  ├─ _worker.js             Pages Function，唯一的后端
│  └─ index.html             占位页
├─ database/init.sql         建表、视图、触发器、示例学科
└─ README.md
```

文档地图：

| 文件 | 内容 |
| --- | --- |
| `web/ai/study-atlas/SKILL.md` | GPT 入口，按任务跳转到 references |
| `references/api.md` | 接口清单、CORS、限流与错误 |
| `references/publish.md` | 试卷字段、版本规则与发布流程 |
| `references/review.md` | 读取作答并在聊天中复盘 |
| `references/revise.md` | 修订答案与重判 |
| `references/backup.md` | 备份与恢复 |
| `schema.json` / `sample.json` | 试卷校验与样例 |

## 数据与安全设计

- **试卷版本化**：按 `(卷号, 版本)` 存储，只增不改；新版本必须填写修订原因，旧作答仍可追溯到当时那版。
- **作答不可篡改**：试卷、作答、响应、审计表加触发器，禁止 `UPDATE`/`DELETE`；答案纠错走 `regrade` 生成 `corrections`，原始分与新分同时保留。
- **判分在服务端**：浏览器只提交选择，分数由 `_worker.js` 对照题库计算。
- **Token 只存哈希**：数据库保存摘要，不保存明文；网页生成的 Token 只在本机浏览器和部署变量里。
- **来源白名单**：只回应 `ORIGIN` 中列出的精确来源，其余返回 403。
- **限流与体积**：每 IP 每分钟约 60 次请求，`POST` 上限 128 KiB，响应一律 `no-store`。
- **两种权限相互独立**：网页 Token 只能通过受控接口读写；GPT 用的是 Cloudflare 数据库授权，两者互不替代。
- **前端加固**：CSP、`X-Frame-Options: DENY`、`Referrer-Policy: no-referrer`，题目文本按数据渲染。

## 凭证管理

- 在设置里可以复制地址和 Token、测试连接、更换数据源、清除本机连接。
- 重新生成 Token 后旧值立即失效，其他设备需要重新绑定。轮换只对当前部署的 `TOKEN` 生效；如果之后又改了后端 `TOKEN`，直接使用新的变量值重新连接。
- 若 Token 丢失，在后端设置一个全新的 `TOKEN` 并重新部署，然后在每台设备上重新连接。
- 共享设备用完后清除连接。不要把 Token 放进链接、截图、聊天、日志或 AI 提示词。

## 备份与恢复

- **完整备份只有一种**：用 D1 的导出功能拿到完整 SQL，包含题库和旧版本。
- 网页设置里的「导出学习记录」只包含 `subjects`、`points`、`attempts`、`responses`、`tasks`、`audit`、`system_meta`，不含试卷与解析，**不能当作数据库备份**。
- 恢复时先在空白库里验证表结构、行数、外键和历史分值，核对通过再切换，旧库保留不删。

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 提示「来源未授权」 | 当前前端来源不在 `ORIGIN` 里 | 把完整来源（含协议，不带末尾斜线）加入 `ORIGIN` 并重新部署 |
| 提示 Token 无效或已失效 | Token 被轮换、后端 `TOKEN` 被改动，或填成了 Cloudflare 管理令牌 | 用正确的 `sy1_` Token 重新绑定 |
| 提示「请求频繁」 | 同一 IP 每分钟超过约 60 次 | 等一分钟再试，批量读取时放慢分页 |
| 提示请求超过 128 KB | 单次提交体积过大 | 拆成多批发布试卷 |
| 交卷提示「已有新版」 | 作答期间试卷发布了新版本 | 保留草稿，刷新后打开新版重新交卷 |
| 交卷提示「提交编号冲突」 | 同一提交 ID 提交了不同内容 | 清除该草稿后重新作答，不要复用旧 ID |
| 页面一直停在开屏动画 | API 根地址填错，例如带了 `/api` | 只填根地址，如 `https://api-study.tianjiaji.top` |
| 换浏览器后看不到记录 | 连接信息只存在本机 IndexedDB | 重新填写 API 地址和 Token |
| 提示此试卷正在另一标签页作答 | 单标签页锁生效 | 在其中一个标签页完成或关闭 |

## 开源协议

本项目以 MIT 协议开源，可自由使用、修改和分发，完整文本见仓库根目录的 `LICENSE`。
