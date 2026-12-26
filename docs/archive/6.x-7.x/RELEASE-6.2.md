# 拾页 6.2.0-rc.1 使用与交接

本包是基于 7635597 的本地候选版本。保留原作者 404-Wont-Fix 的署名和 MIT 许可。生产环境未变动。旧交接报告、截图和日志仅用于追溯历史。

## 先体验

在隔离的 QA 数据库完成下文升级。打开记单词，先初识至少四个有不同中文释义的单词，建议含一个带完整英文例句的词。完成同步后进入「趣味练习」。从「学习统计 → 词汇学习分析」切换 7、28、90 天。设置中的「智能学习 · 模型与预算」控制内置模型或兼容服务，与旧的外部助手访问凭证分开。

- 词块补全取常见后缀或按长度分段，显示缺口。单词拼图与字母拼图点选后可以撤回。中英配对先点英文再点中文。句子排序按词库原句还原，不评价其他可能正确的语序。近形辨析按长度与字母位置筛选。自动混合优先近期非独立正确次数多的词。练习不足时给出提示。
- 题面和选项保存在本机。关闭或刷新后重新进入练习可继续。保存失败时保留本题并可用同一编号重试。清除站点数据会移除本机未同步的回合。每组配对按一道题记录。
- AI 例句仅按需请求。使用第三方可能收费。确认语义和翻译后手动收录，只有核对后的例句可作为新版语境证据。也可自行录入，无需开启 AI。游戏结果不更新 FSRS。
- 每日 10 个新词、25 分钟为默认目标。今日计划超过预算时按预计耗时取子集。出现「积压较多 · 先复习」可临时切为只复习，不改变长期目标。自定路线与游戏允许额外学习。

![趣味练习](verification/menu.png)

![学习分析，使用测试数据](verification/report.png)

## 安装和验证

需要 Node 24，Python 3 与 Playwright、Chromium。由项目根目录执行。

```sh
npm ci
npm run build:api
npm run check:api
npm test
python -m pip install playwright
python -m playwright install chromium
npm run test:all
```

可通过 CHROMIUM 环境变量指定现有 Chromium 可执行文件。PYTHON 指定 Python。测试会启动本地回环服务，并在上一级目录输出浏览器截图。两个浏览器用例会真实等待约 100 秒，不能缩短到 90 秒以内。浏览器测试仅用临时数据库和模拟数据。入口为 web/、api/，修改 backend/ 后必须重新构建。请勿将整个源码目录公开部署。

## 升级顺序

先停止写入、导出完整数据库，在独立实例验证恢复。网页学习备份无法替代运维全量备份。核对目标环境、数据表、版本和记录数量，不要在现有库执行 init.sql。

| 来源 | 隔离环境中执行 |
| --- | --- |
| 新安装 | database/init.sql |
| Phase 2 标准版 | database/upgrade-6.1.sql → database/upgrade-6.2.sql |
| Phase 3 早期预览，仅有旧神经元定价字段 | database/upgrade-6.1-preview.sql 仅一次 → database/upgrade-6.1.sql → database/upgrade-6.2.sql |
| Phase 3 正式结构，已经有 currency 等字段 | database/upgrade-6.2.sql |

检查 smart_migrations 中的 6.2-evidence-v2，并核对 PRAGMA foreign_key_check。升级不会批量改写历史等级。下一次正式学习按新版判定，旧等级可能变化。历史缺失的提示、重试数据不推测。若需回滚请同时恢复升级前完整数据库和旧代码，过程中发生的新写入需先单独留存。

### 备份和恢复

网页导出包含清单、行数和数据 SHA256，排除鉴权及服务商凭证。请在停止其他设备写入后导出，大库分多次读取，并非跨请求一致快照。预览和恢复只写全新的本地 SQLite 文件，不自动替换云数据库。

```sh
node scripts/restore.mjs study.json
node scripts/restore.mjs study.json recovered.sqlite
node scripts/snapshot.mjs before.sqlite private-copy.sqlite
```

第一条在内存中完成结构、摘要、外键和完整性校验。旧 schema 1.0 只尝试恢复已包含的同结构数据，缺少关联记录时停止。第三条用于完整的本地 SQLite 运维副本，可能含敏感配置，请单独保管。远程 D1 需另用平台完整导出与恢复流程，避免直接将 SQL 文本作为 SQLite 文件读取。

## 业务规则与数据字典

- L1 初识，L2 英选中独立答对，L3 英选中和中选英各连续答对至少两次、各跨两个独立作答日，L4 再通过两个不同核对语境。L5 增加主动回忆和拼写或听写要求。L4 是备考目标。保持率按分能力默认值加全局设置与 0.90 的差值，限制在 0.70–0.99，影响后续调度。
- word_events 记录正式事件，event_evidence 以 event_key 连接，action_id 为新前端逻辑动作的唯一编号。重复批次沿用回执，跨批次重复动作拒绝并回滚。旧客户端无此编号时只具备旧批次与版本保护。retry、helped、guessed、attempt_index、received_at 分别为订正、提示、主动标猜、尝试序号、服务端接收秒。extensions 保存规则版本、题型、首答与路线。learning_batches 保留兼容镜像。study_events 视图排除已匹配的新镜像。v_learning_daily_v2 为按日按能力汇总的视图。
- game_attempts 单独记录玩法、是否正确、是否辅助和作答时间。游戏计时近似，未用于正式评分。学习自然日 UTC+8，AI 预算 UTC。ai_leases 中 held 表示尚未发送，sent 表示已准备发出，settled 表示本地结算。超过 180 秒的 held 释放，sent 转 unknown 并保守计入预留额。后续状态读取或调用时清理。缺失用量保守估算，无法替代服务商账单。旧版孤立预留需单独对账。
- 学习分析 14 项为本轮重新定义。天数、会话数、词数按窗口去重，答题次数、有效分钟、普通正确率和独立正确率只看正式单词作答。首答正确率仅统计有首答证据的记录。重试、提示、标猜以新版证据累计。L4 及以上和到期核心能力为当前快照。游戏次数独立计数。次日首次独立答对为补充观察，按练习日和单词去重，只纳入次日有正式首答者，少于 5 个样本不展示比例。不能据此断言玩法具有因果效果。
- 观察接口为 GET /api/learning-report?days=28。可选云端核对为 GET /api/analytics-shadow?days=28。后端绑定与开关见 wrangler.toml.example。写入与查询默认独立关闭，真实账号和 SQL Token 不入库。按环境使用独立 D1、Binding、Token 和 atlas_qa_v1 或 atlas_prod_v1 数据集。写入仅包括类别、事件数量、正确数和时长，分别使用 index1、blob1 版本、blob2 类别和 double1–3。查询按采样权重估算，缓存在进程中 15 分钟。限流按实例计，不等同于账户总限额。

## 验收边界

本包未连接生产 Cloudflare、真实 AI 或真实 AE。D1 线上触发器、配额、真实调用用量和计费均需 QA 复验。未启用自动跨服务商重试。第三方只应接入可信 HTTPS 地址，域名解析后的出口控制需另行核验。AI 管理界面含添加和切换，部分高级编辑仍需 API。游戏为本机点击式玩法，词块不等同于词源，干扰项不保证语义无歧义。旧客户端、历史部分导入、跨设备同时答题和真实手机触控仍需进一步验证。

学习分析使用 D1 聚合和可选 AE 抽样核对，未建立离线数仓。长期掌握与真实提分尚未验证。模拟假定每天固定加入 10 词，每个新词覆盖双向识别，部分额外拼写及语境。中断模拟跳过第 36–42 天且不补发这七天的新词。模拟的积压单位为到期能力，不等于单词数。报告见 verification/continuous.txt 与 verification/interruption.txt。
