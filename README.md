> **网页端 10.2.0 开发存档**　[本轮清单与续开发入口](CHECKLIST-10.2.md) · [场景截图](verification/shots-10.2/) · [分阶段验证](verification/results-10.2.txt)
>
> 从 10.0 更新仅需替换前端。保留现有 API 和 D1，无需 SQL。源码包内 dist 是已构建的静态站点，直接部署其内容即可。若连接源码仓库构建，使用 Node 24、构建命令 `npm run build:web`、输出目录 `dist`。

# 拾页 · Study Atlas

原作者 **404-Wont-Fix** · [MIT License](LICENSE)

拾页是一个单用户、可自行部署的多学科学习空间：D1 保存词库、作答和复习状态，网页负责学习、练习和场景玩法，AI 只做可降级的辅助内容，不参与判分、掌握或 FSRS 调度。

## 当前能力

- **记单词**：初识、英选中、中选英、句中词义、字母补全、独立回忆、听写、自然拼读等能力独立记账；FSRS-6 负责何时复习，L0–L5 负责教学掌握。
- **每日计划**：默认 10 个新词、25 分钟预算，可设 0–100 新词；核心能力优先，辅助能力保留时间份额，到期事实不被删除。
- **趣味场景**：拾光群岛、星轨列车、机械打字机、深夜电台、语法法庭、情景小镇、密信修复、记忆潜航、时光挑战、私人故事书、词汇花园等。场景只做辅助练习，不直接改正式复习间隔。
- **AI 服务**：Workers AI 或 OpenAI Compatible 服务商，统一预算、缓存、并发、超时、输出校验与降级；默认关闭，需 Owner 显式启用。
- **兼容**：旧 `learning_batches`、`word_path` 和 `/practice` 入口继续保留；历史普通正确不会迁移为独立正确。

## 快速开始

要求 Node.js 24、npm，浏览器测试另需 Python Playwright 与 Chromium。

```sh
npm ci
npm run build              # 生成 dist/ 与 api/_worker.js
node --check api/_worker.js
```

数据库：

- 全新环境用 `database/init.sql`。
- 已有 6.x/7.x 环境按旧迁移链升级后再使用 8.x 前端；8.4 升至 10.0 只替换 `dist/` 静态资源，不运行新的 SQL。
- 迁移前先导出 D1，并在隔离库演练；不要对已有库重新执行 `init.sql`。

部署沿用现有 Cloudflare Pages 项目，但不再手工上传目录：仓库已暂停推送触发。手动运行发布工作流后，GitHub Actions 把 `dist/` 发布为 `pages-web` 分支、把编译后的 `api/_worker.js` 发布为 `pages-api` 分支，两个 Pages 项目分别绑定这两个分支即可；同一工作流还会自动打包前后端 zip 并发布 GitHub Release（说明聚合上次发版以来的全部提交）。详见 [docs/deploy-branches.md](docs/deploy-branches.md)。`wrangler.toml.example` 只给出 QA 示例，不要提交真实账户 ID、Token 或密钥。

## 测试

```sh
npm test                    # 构建 + 全部 Node 测试
npm run test:all            # 追加当前浏览器测试
```

浏览器测试需要设置 `CHROMIUM` 为可执行文件路径。8.x 场景可单独运行：

```sh
python tests/atelier.py
python tests/rail.py
python tests/rail-touch.py
python tests/typewriter.py
python tests/journey.py
python tests/smoke-ui.py
```

测试使用本地内存 D1 和 fixture，不连接生产库。完整清单和 MCP 快捷登录见 [tests/README.md](tests/README.md)。

## 目录

| 路径 | 说明 |
| --- | --- |
| `ui/` | React、TypeScript、Matsu 组件、主题与交互 |
| `web/` | HTML 入口和兼容模块；`js/learning/` 词汇学习，`js/practice/` 练习，`js/scenes/` 场景，`css/` 分层样式 |
| `backend/` | Worker 源码；`backend/ai/` AI 服务，`backend/learning/` 学习引擎 |
| `api/` | 构建后的 `_worker.js` 与健康页 |
| `database/` | `init.sql`、增量迁移与回滚脚本 |
| `tests/` | Node 与 Playwright 测试；`tests/legacy/` 是旧版探索脚本 |
| `docs/` | 技术债、个性化审计、AI 资料；`docs/archive/` 是 6.x/7.x 历史 |
| `verification/` | 8.x 场景截图与测试结果 |

## AI 教学接入

入口是 [SKILL.md](web/ai/study-atlas/SKILL.md)。它只列出任务、权限边界和下一步该读的文件；查进度先看学科摘要，讲错题时再取指定提交的明细；只有需要发新卷时才读发布格式。

## 历史

6.x/7.x 的发布说明、技术交底、旧测试和旧截图已归档到 [docs/archive/6.x-7.x/](docs/archive/6.x-7.x/)。当前入口以本 README、[ARCHITECTURE.md](ARCHITECTURE.md) 和 [RELEASE-8.4.md](RELEASE-8.4.md) 为准。
