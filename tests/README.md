# 测试

在项目根目录使用支持 node:sqlite 的 Node.js 24。先执行 `npm run build:api`，再运行以下测试。每次均使用隔离内存数据库。

```sh
node tests/ai.mjs
node tests/learning.mjs
node tests/studio.mjs
node tests/folio.mjs
node tests/solo-reasons.mjs
node tests/compile-plan.mjs
node tests/smart-learning.mjs
node tests/fsrs-intervals.mjs
node tests/simulate-30-days.mjs
node tests/simulate-90-days.mjs
node tests/plan-scheduler.mjs
node tests/plan-targets.mjs
node tests/ai-service.mjs
node tests/ai-providers.mjs
node tests/phase3-migration.mjs
node tests/independent-judgment.mjs
node tests/legacy-migration.mjs
node tests/entry-consistency.mjs
node tests/scale-learning.mjs
```

浏览器测试需要 Python Playwright 和 Chromium。可用 CHROMIUM 环境变量指定可执行文件。依次执行，不要并行占用本地 8731 端口。脚本向上一级目录输出测试截图。fixture.mjs 仅供本机测试，不要作为后端部署。测试使用虚拟麦克风、模拟系统朗读完成事件及测试数据，不连接生产库。

```sh
python tests/browser.py
python tests/phase1-ui.py
python tests/phase2-ui.py
python tests/phase2-phrase-ui.py
python tests/phase2-weak-ui.py
python tests/phase2-plan-ui.py
python tests/scratch.py
python tests/scroll.py
python tests/mobile.py
python tests/tabs.py
python tests/journey.py
python tests/controls.py
python tests/polish.py
python tests/scope.py
python tests/smoke-ui.py
```

`tests/ui_helpers.py` 提供登录、路由和场景截图的可复用封装；`tests/smoke-ui.py` 跑记单词、星轨列车、机械打字机和未完成航程弹窗。使用 Playwright MCP 时可直接执行 `tests/mcp-login.js`（fixture 端口 8731），避免重复生成登录步骤。
