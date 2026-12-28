# 部署分支（pages-web / pages-api）

`main` 只保存源码。GitHub Actions 会在每次推送到 `main` 后自动生成两个**只读的部署快照分支**，Cloudflare Pages 分别绑定它们：

| 分支 | 内容 | 对应 Pages 项目 |
| --- | --- | --- |
| `pages-web` | `web/` 的全部文件，位于仓库根目录 | 前端静态站点 |
| `pages-api` | 编译后的 `api/_worker.js` + `api/index.html` | 后端 Functions 站点 |

工作流：`.github/workflows/publish-deploy-branches.yml`。它不修改 `main`，也不需要手工维护部署分支。

## 日常流程

1. 改 `web/`、`backend/`、`api/` 或构建脚本。
2. 提交并推送到 `main`。
3. Actions 自动执行：`npm ci` → `npm run build:api` → 重建两个孤儿快照分支 → 强制推送。
4. Cloudflare Pages 检测到 `pages-web` / `pages-api` 更新，自动部署。

只改文档、测试（`docs/`、`tests/`、`verification/`）不会触发部署。

## Cloudflare Pages 设置

两个项目都选择 **Git 集成**，生产分支分别是 `pages-web`、`pages-api`，并填写：

- Framework preset：`None`
- Build command：留空
- Build output directory：`/`
- Root directory：留空

API 项目继续使用 Pages Functions 高级模式：仓库根目录的 `_worker.js` 会被识别。D1 `DB` 绑定、`TOKEN`、`AI_SECRET` 等仍在 Cloudflare 项目设置里维护，不进入仓库。

> 如果 API 项目之前绑定的是 `api/` 目录或别的分支，改为 `pages-api` + 输出 `/` 即可；`api/index.html` 和 `_worker.js` 已在分支根目录。

## 首次启用

1. 把工作流与源码提交并推送到 `main`。
2. 打开 GitHub 仓库 → Settings → Actions → General → Workflow permissions，选择 **Read and write permissions**（工作流已声明 `contents: write`，但仓库设置不能是只读）。
3. Actions → 「发布部署分支」→ Run workflow，或等下一次推送触发。
4. 确认远端出现 `pages-web`、`pages-api`，再到 Cloudflare 绑定分支。

## 注意

- 部署分支由 Actions **强制推送**覆盖，不要在上面直接改文件；改动会在下一次发布时丢失。
- 若给 `pages-*` 开了分支保护，请允许 GitHub Actions 强制推送，或把这两个分支排除在保护规则外。
- 分支快照是“当前工作树内容”，不保留 `web/` 的历史；需要追溯请查看 `main`。
- 需要手工重发时，运行 `workflow_dispatch` 即可，不需要空提交。
- 本地验证工作流逻辑可执行 `npm run build:api` 后按工作流中的 `git read-tree` 步骤生成临时分支；正常使用不需要。
