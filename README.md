# 拾页 · Study Atlas

个人练习与复盘工具。Web 和 API 各自部署到 Cloudflare Pages，仅 API 绑定 D1。GPT 通过已授权的 Cloudflare 连接读取或发布试卷，分析留在聊天中。
## 完成第一轮练习

下面用一套数据结构练习走完整个过程。你也可以把范围改成英语第一课、某一章数学，或上一次做错的知识点。
打开 [学习桌](https://study.tianjiaji.top)，填写后端根地址 `https://api-study.tianjiaji.top` 和个人应用 Token。不要追加 /api，也不要填写 Cloudflare 账户令牌。验证成功后，浏览器通过 IndexedDB 保存连接。换浏览器或域名需重新配置。

选择试卷后可标记「不会」或「猜的」。交卷后，在 GPT 中提供卷号或提交 ID，要求读取真实记录并讲解。AI 先读 [SKILL.md](https://study.tianjiaji.top/ai/study-atlas/SKILL.md)，再按任务读取 references 下的说明。阅读文档本身不授予数据权限。

### 3. 答题时记下有没有把握

1. 将仓库解压后上传，保留 web、api、database 三个目录。先将 web 中的自定义域名和 pages.dev 地址替换成自己的地址，尤其检查 app.js 开头的 standard 和 AI 文档链接。若修改库名，同步修改 AI 指引。不要把私人 Token 放入仓库。
2. 创建空的 D1 数据库 study-atlas。安装 Wrangler 并登录后，在仓库根目录执行 `npx wrangler d1 execute study-atlas --remote --file=database/init.sql`。初始化包含示例学科，不包含个人试卷和答题记录。已有库先备份，跳过初始化。
3. 创建后端 Pages 项目，连接该仓库，根目录保持仓库根，框架选无，构建命令留空，输出目录填 api。使用高级模式入口 _worker.js。在生产环境添加 D1 绑定 DB，选择上一步的库。
4. 配置生产变量 ORIGIN，填写允许的前端完整来源，例如 `https://study.example.com,https://my-web.pages.dev`，末尾不加斜线。设置 TOKEN，使用下方命令在自己设备上生成。建议自部署时选择加密变量。保存后重新部署。预览环境不要绑定生产库和生产凭证。
5. 创建第二个 Pages 项目连接同一仓库，输出目录填 web，其他构建选项同上。前端无需绑定数据库或设置 Token。分别绑定两个域名。访问后端 /api/health 检查在线状态，再用前端验证登录和试卷列表。
6. 在 GPT 中授权 Cloudflare，按 web/ai/study-atlas/references/publish.md 发布第一份试卷。数据库写入权限独立于网页 Token。

准备一个 Cloudflare 账户、一个 GitHub 仓库，以及安装了 Node.js 和 npm 的终端。项目使用两个 Cloudflare Pages 项目和一个 D1 数据库，两个 Pages 项目可以连接同一个仓库。

| 仓库路径 | 用途 |
| --- | --- |
| `web/` | 静态学习桌、样式、浏览器脚本和公开的 AI 说明 |
| `api/_worker.js` | Pages 高级模式后端，负责身份验证、读卷、提交和查询 |
| `database/init.sql` | 创建数据库表、视图、触发器及初始学科 |
| `web/ai/study-atlas/` | AI 入口和各项任务的分步文档 |

### 1. 初始化 D1

解压项目包，把目录内容放在仓库根目录。进入该目录，在终端执行以下命令。已有生产库请先备份，跳过建库和初始化步骤。

```sh
npx wrangler login
npx wrangler d1 create study-atlas
npx wrangler d1 execute study-atlas --remote --file=database/init.sql
npx wrangler d1 execute study-atlas --remote --command="SELECT s,name FROM subjects"
```

新库应列出英语、数据结构、高等数学和计算机基础。**只有学科、没有个人试卷是正常的**，第一份卷子通过出卷便笺发布。

### 2. 创建前后端 Pages 项目

将仓库推送到 GitHub，在 Cloudflare Pages 中分别创建两个项目并连接该仓库。框架选择无，根目录用仓库根目录，构建命令留空。

| 项目 | 构建输出目录 | 生产环境配置 |
| --- | --- | --- |
| 前端 | `web` | 无需数据库绑定或凭证 |
| 后端 | `api` | D1 绑定 `DB`，环境变量 `ORIGIN` 和 `TOKEN` |

记下两个项目的实际访问地址。可以使用默认的 Pages 域名，也可以分别绑定自定义域名。

### 3. 配置后端

在后端项目生产环境中，将 D1 绑定命名为 `DB`，指向刚才创建的数据库。将 `ORIGIN` 设为允许访问的前端来源，例如 `https://study.example.com,https://my-web.pages.dev`，各项以逗号分隔，末尾不加斜线。

在自己的设备上运行以下命令生成一个随机应用 Token。

```sh
node -e "console.log('sy1_'+require('node:crypto').randomBytes(32).toString('hex'))"
```

将完整输出保存到密码管理器，并在后端设置为 `TOKEN`，建议选择加密变量。保存后重新部署后端。不要把真实凭证提交到 GitHub，也不要把生产库或凭证绑定给预览环境。

### 4. 换成自己的地址并验收

在 `web/` 中搜索并替换原站的前后端域名，包括 `study.tianjiaji.top`、`api-study.tianjiaji.top`、`study-atlas.pages.dev` 和 `api-study-atlas.pages.dev`。重点检查 `app.js` 开头的默认 API 地址、出卷指令里的文档链接和 `SKILL.md` 里的在线目录。改用其他库名时，也要同步更新指令和说明中的数据库名。

推送改动，等待部署完成。依次确认以下事项。

- [ ] 打开后端的 `/api/health` 能收到响应。这个公开接口只检查服务是否在线。
- [ ] 打开前端，核对默认 API 地址属于自己，再输入 Token，能看到学科列表。
- [ ] 打开前端的 `/ai/study-atlas/SKILL.md`，能看到任务目录。
- [ ] 通过出卷便笺发布一套 5 题练习，提交后能在答题记录中找到，再让 GPT 读回同一份得分。

## AI 如何按需读取说明

入口是 [SKILL.md](web/ai/study-atlas/SKILL.md)。它只列出任务、权限边界和下一步该读的文件。查进度时先看学科摘要，讲错题时再取指定提交的明细。只有需要发新卷时，才读取发布格式。

[查进度](web/ai/study-atlas/references/context.md) · [发卷](web/ai/study-atlas/references/publish.md) · [复盘](web/ai/study-atlas/references/review.md) · [修订与重判](web/ai/study-atlas/references/revise.md) · [备份与恢复](web/ai/study-atlas/references/backup.md) · [接口说明](web/ai/study-atlas/references/api.md)

## 常见问题

**网页能答题，为什么 GPT 说看不到记录？**

网页和 GPT 使用两套授权。先确认已经正式交卷，再确认当前对话选择了 Cloudflare，并且连接的是后端绑定的同一个 D1 库。不要用发送网页 Token 的方式解决这个问题。

**连接时报 401 或 403 怎么办？**

401 时先核对后端地址和当前有效的应用 Token。403 时检查后端 `ORIGIN` 是否包含浏览器地址栏中的前端来源，尤其是从默认域名切换到自定义域名之后。修改生产变量后重新部署。

**网页里重新生成了 Token，其他设备还能用吗？**

其他设备需要重新填写新值。网页轮换不会同步改写 Pages 的 `TOKEN` 环境变量，请及时保存新值。若所有设备都丢失了凭证，可在后端配置全新的随机 `TOKEN` 并重新部署。

**清理缓存会丢失作答吗？**

系统设置里的「清除试卷缓存」保留草稿、待提交记录和连接信息。直接清除浏览器站点数据会删除本机内容。正式交卷记录保存在 D1 中。完整迁移前请导出 D1 并在空库验证恢复，网页导出的学习数据不能替代完整数据库备份。
