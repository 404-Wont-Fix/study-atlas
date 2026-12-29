# 拾页 10.2.0 开发存档

2026-12-29 暂停。基于 GitHub main 的 3f7f88c 和工作区 10.1 修改。恢复时以本包为起点，保留用户修改。未推送、未部署，后端和 SQL 未变。请勿只取 dist 继续开发。

## 本轮已做

- [x] React + TypeScript 按业务拆为 ui/shell、exam、study、vocabulary、games、analytics、settings，ui/index.tsx 负责入口和页面切换。
- [x] 接入 13 个训练场景。ui/games/workshop.tsx 管理图书馆、工厂、花窗、密信，worlds.tsx 管理小镇、法庭、故事，signals.tsx 管理潜航、计时、电台、连线，train.tsx 和 press.tsx 分别接入列车与打字机。正式学习与专项共用机械键盘。
- [x] 选关、续练确认、判题反馈、通用结算和词汇花园组件化，保留存档键与同步协议。修复拼图字格被旧样式撑满和统计周期切换残留。
- [x] 设置子面板、日历侧栏、历史词汇练习、统计明细导航、趋势图、知识点和云端采样接入 React。
- [x] npm run build、npm test 通过。verification 内有分阶段本地测试记录和 14 组桌面与竖屏截图，含模拟数据。截图不等同于真机验收。

## 下次从这里继续
 
- [ ] 首先单独复测 tests/typewriter.py 第 97 行，排查回车后正确反馈超时。并发回归时草稿纸曾遇上 dist 重建，复测以最终冻结包为准。

- [ ] 优先把 web/js/learning/night.js 的 render5、日期选择和预览改成 ui/vocabulary 独立 TSX 组件，保持 parse5 表单与存档行为。回归 journey、phase2-plan-ui。
- [ ] 继续替换 Atlas.markup 和 parse 接收的旧界面模板。包括 web/js/app.js 的工具栏、筛选、弹窗，pages/studio.js、practice/quiz.js 的训练工具，practice/practice.js 的设置、错题修复和部分报告，pages/insights.js 的静态统计面板。区分 SVG 插画和界面模板。
- [ ] 迁移仍直接操作 DOM 的答题卡、数学板、草稿工具界面和场景事件。保留数据接口、调度、音频和绘图逻辑，按模块逐步解除全局变量依赖。继续清理 web/css 的旧场景样式和重复选择器。
- [ ] 最终冻结构建后再完整串行跑 npm run test:all，避免构建中途重写 dist 干扰浏览器。补做真实手机触摸、真实语音和 AI 联调。本包不是百分百迁移验收版。

## 复现

使用 Node 24，npm ci 后 npm run build。源码在 ui 和 web，静态输出在 dist。浏览器测试需要 Python Playwright，CHROMIUM 指向 Chromium 可执行文件。设置 ATLAS_SHOTS 为已有目录后执行 python tests/atelier.py 可重新生成截图。发布需另行确认。
