# 拾页 9.0 · 山谷书桌

基线为 404-Wont-Fix/study-atlas 的 a54c175da4b4778ce903b25d6b6cb9ca4e8f05e4。此包包括源代码和已构建的静态站点。现有 8.4 实例无需执行任何 SQL。前端沿用既有 API 地址、身份验证、本机草稿与复习进度键。不要清除浏览器站点数据。

## 试用

- 打开学习桌，点太阳或月亮切换主题。风车通往日历，打开的笔记本通往试卷夹，书堆通往词库，杯子通往学习工具。全部入口也可通过导航访问。
- Ctrl + K 或 ⌘ K 查找页面、学科和试卷。用方向键选择，Enter 打开，Esc 返回。试卷结果会直接开始或继续该卷。查找只检索当前已加载的数据。
- 试卷夹支持状态、类型、学科和关键词过滤。记录页可按日期查看。打开错题本或知识点，选择学科继续。
- 设置顶部可直接跳转到学习偏好、连接、语音、AI、备份与手册。减少动效会暂停新插画动画。原有游戏内部动效仍按各场景设置运行。

## 开发边界

- Node 24 下运行 `npm ci` 和 `npm run build`。只改网页可用 `npm run build:web`。从 `web/` 启动本地静态服务。GitHub Actions 也会执行前后端构建。静态站点无需额外 Node 服务。
- `frontend/main.tsx` 负责 React 根、连接、导航、快速查找、学习桌和设置索引。`Collections.tsx` 负责试卷、记录和学科目录。`Words.tsx` 负责学习计划与训练入口。`Valley.tsx` 包含原创 SVG。Vite 将这些文件构建至 `web/v9/`。不要手改产物。
- `web/js/app.js` 继续维护页面调度、异步加载、业务状态与事件委托。React 接收展示数据，使用 data-a 和 data-lab 交给现有业务动作。仅将站内模板生成的便笺、记录和场景标记传入 HTML 插槽，新增用户输入应使用 JSX 文本。
- 答题器、结果详情、数学键盘、草稿纸、日历、统计大屏、各游戏引擎和设置表单继续使用原有实现。主题通过共享变量和局部样式接入。未迁移数据库，未接入额外模型，未上线。
- 浅色变量来自 [Matsu registry](https://matsu-theme.vercel.app/r/matsu-theme.json)，深色为拾页自配。Radix Dialog、Zustand、Tailwind utilities 和 Lucide 用于新组件。字体独立打包到同源目录。相关许可见 `web/licenses/`。

## 验证

运行 `npm test` 检查后端。浏览器测试需要 Python Playwright 和 Chromium，设定 `CHROMIUM` 为浏览器可执行文件路径后运行 `npm run test:all`。本地测试使用隔离的测试数据，未验证真实 Cloudflare 账号、AI 调用或生产同步。详见 [验收清单](CHECKLIST-9.md)。
