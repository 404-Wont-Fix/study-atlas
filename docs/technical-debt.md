# 8.3 技术债与待办

> 状态：`[本轮处理]` 表示 8.3 计划内；`[未处理]` 表示仍开放；`[已处理]` 完成后更新。旧的 6.x/7.x 技术交底已归档到 [archive/6.x-7.x/technical-handover](archive/6.x-7.x/technical-handover/)。

## P0

- 未发现本地可复现的 P0。生产 D1、真实 Workers AI Binding 仍未验证，不能把“本地无 P0”当成生产无 P0。

## P1

| 项 | 状态 | 位置 | 说明 |
| --- | --- | --- | --- |
| 结算同步冲突后无出口 | `[已处理]` | `web/js/learning/stage.js:25`、`folio.js:217/228` | 未同步时只有“重试/冲突处理”，冲突处理只能放弃；增加保留本机记录返回、重新加载词库重试、明确的放弃确认 |
| 听原句静默降级 | `[已处理]` | `web/js/scenes/rail.js:49/88` | 点击后 `q.help=true`，但按钮事前没有提示；增加“计为辅助”说明 |
| AI pending/预留无回收 | `[未处理]` | `backend/ai/service.js` | Worker 中断可能长期占用预算；需要 lease/超时 reaper 与对账测试 |
| 第三方费用跨币种混算 | `[未处理]` | `backend/ai/service.js` | `getCostUsage` 按 provider/period 求和，未按 currency 分组；付费启用前必须修 |
| 两套事件日志口径 | `[未处理]` | `backend/app.js`、`word_events`/`learning_batches` | 首页、统计、计划可能读不同源；Phase 4 前应定 `word_events` 为唯一权威 |
| 真实 AI/QA Binding 未验证 | `[未处理]` | `backend/ai/providers.js`、`service.js` | 没有 QA Binding；保持 `AI_ENABLED=false` |

## P2

| 项 | 状态 | 位置 | 说明 |
| --- | --- | --- | --- |
| 打字机视觉重心与大小写 | `[未处理]` | `web/css/scenes/typewriter.css` | 键盘/装饰占比大，目标词偏小；键盘大写、答案小写；建议后续单独做视觉走查 |
| 结算/复盘全屏留白 | `[已处理]` | `web/js/practice/practice.js:348`、`world.css:2` | 改为紧凑居中弹窗 |
| 复习工具条分组不清 | `[已处理]` | `web/js/learning/folio.js:99-102` | “作答状态”和“提示工具”视觉同级；加分组和标签 |
| 双进度无说明 | `[已处理]` | `web/js/learning/stage.js:6` | 阶段计数与全轮计数同时出现；补“本关/全轮” |
| 列车底部手柄裁切 | `[已处理]` | `web/css/scenes/rail.css:82/192` | 桌面 800 高时拨杆折到视口外；dock 全局 sticky |
| 打字机重复回车 | `[已处理]` | `web/js/scenes/typewriter.js:21/26`、`typewriter.css:167` | 桌面拨杆与键盘回车重复；按断点只留一个可见入口 |
| resume 焦点陷阱 | `[未处理]` | `web/js/practice/practice.js` | 弹窗没有 inert/焦点循环；低风险后续补 |
| 8.x 测试未入门禁 | `[已处理]` | `scripts/test-all.mjs` | Python 正则不包含 atelier/rail/typewriter/journey/smoke |
| 文档版本滞后 | `[已处理]` | `README.md`、`ARCHITECTURE.md`、`web/ai` | 已统一 8.3；旧文档归档 |

## P3

- 旧 `/practice`、`learning_batches`、`vocabulary` 兼容层仍双写；统计口径需要长期收敛。
- `tests/legacy/` 保留旧脚本，不纳入默认门禁。
- `web/js/app.js` 与 `web/css/style.css` 仍是单文件/全局状态，后续可继续拆模块。
- 游戏内容多样性受词条例句质量影响；同一模板例句会让星轨列车看起来重复。
