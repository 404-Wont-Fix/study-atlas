# 拾页 8.3 · 清理与关键体验修复

更新 `web/` 静态前端、后端版本标记和 `/api/folio` 的 409 错误码；沿用 8.1/8.2 的 D1 结构、接口字段和正式学习记录，不新增 SQL。

## 清理

- 6.x/7.x 发布说明、技术交底、旧测试和旧截图归档到 `docs/archive/6.x-7.x/`、`tests/legacy/`、`verification/archive/6.x-7.x/`。
- 根目录只保留当前 README、架构说明、8.x 发布说明和工程配置；旧升级长文不再作为入口。
- 删除 `tests/__pycache__`、`.playwright-mcp`、`.screenshots` 等生成物，并补全 `.gitignore`。
- 版本统一为 `8.3.0`，静态资源版本 `8300`。

## 体验修复

- 拾光群岛未完成航程改为紧凑居中弹窗，保留地图背景；关闭按钮、桌面/移动端尺寸已校正。
- 结算同步冲突增加“重新加载词库并重试”“保留本机记录返回”；不再只能放弃本机本轮。
- 星轨列车“听原句/慢读”明确标注会计为辅助，避免静默降级。
- 打字机回车入口按断点去重：桌面用拨杆，移动端用键盘回车。
- 结算/复盘改为紧凑居中弹窗，减少整页留白。
- 复习页工具条分为“这次作答”和“需要提示”，进度文案区分“本关/全轮”。
- 星轨列车底部手柄在桌面和移动端都完整露出。
- 打字机结算页场景名按当前场景显示，“再来一轮”不再跳到随机混合练习。

## 测试

- Node：`node scripts/test-all.mjs --node`
- 浏览器：`python tests/atelier.py`、`rail.py`、`rail-touch.py`、`typewriter.py`、`journey.py`、`smoke-ui.py`
- 新增：`tests/phase8-conflict.py`、`tests/phase8-recap.py`
- 2026-12-26 全量：24 个 Node 套件与 16 个浏览器脚本全部 PASS；结果见 `verification/results-8.3.txt`。旧截图路径改到 `verification/smoke/`，不再重建已归档的 `verification/menu.png`。

本版仍不包含：自由行走小镇、分支长篇剧情、全量动画资源、云端自定义插图；这些属于后续场景重构。
