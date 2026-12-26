# 测试

在项目根目录使用支持 `node:sqlite` 的 Node.js 24。先执行 `npm run build:api`，再运行以下测试。每次均使用隔离内存数据库。

## Node

```sh
npm run test:backend
npm run test:smart
npm run test:fsrs
npm run test:simulate
npm run test:scale
```

或直接运行全部 Node 套件：

```sh
node scripts/test-all.mjs --node
```

## 浏览器

需要 Python Playwright 和 Chromium，设置 `CHROMIUM` 为浏览器可执行文件路径。脚本使用本地 fixture，不连接生产库；截图输出到 `verification/` 或环境变量指定目录。

当前 8.x 场景：

```sh
python tests/atelier.py
python tests/rail.py
python tests/rail-touch.py
python tests/typewriter.py
python tests/journey.py
python tests/smoke-ui.py
python tests/phase8-conflict.py
python tests/phase8-recap.py
```

学习内核与页面回归：

```sh
python tests/phase1-ui.py
python tests/phase2-ui.py
python tests/phase2-phrase-ui.py
python tests/phase2-weak-ui.py
python tests/phase2-plan-ui.py
python tests/practice-ui.py
python tests/scratch.py
python tests/phase6-voyage-ui.py
python tests/phase7-world-ui.py
```

## 复用登录

- `tests/ui_helpers.py` 提供 fixture、路由、登录和截图封装。
- `tests/smoke-ui.py` 跑记单词、星轨列车、机械打字机和未完成航程弹窗。
- 使用 Playwright MCP 时直接执行 `tests/mcp-login.js`（fixture 端口 8731），避免重复生成登录步骤。

## 旧测试

5.x/6.x 的 `browser.py`、`bar.py`、`hover.py`、`polish.py`、`scope.py`、`mobile.py`、`scroll.py`、`tabs.py`、`controls.py` 已移到 `tests/legacy/`，默认不运行。它们依赖旧 UI 或已知失败，只用于查历史。
