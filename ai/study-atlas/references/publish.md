# 生成、发布并验证试卷

**HTTP 直连**（根路径 /api/ai） POST /publish，正文直接发送下方 batch JSON，不要包 SQL。回执 verified=true 后核对每个 p、v、n。每批最多 512 KiB。仅更新已授权的学科。两条通道使用相同的 JSON 格式和试卷约束。

**Cloudflare 插件及共用规则**

REST /d1/database/{uuid}/query 使用 {sql:"INSERT INTO publish(payload) VALUES(?)",params:[JSON.stringify(batch)]}。batch 示例 {"schema":"1.0","papers":[{"p":"M-01","s":"math","v":1,"title":"加法","type":"基础","note":"说明","groups":{"g1":"材料"},"q":[{"id":"1","g":"g1","t":"single","stem":"$1+1$","o":{"A":"2","B":"3"},"a":["A"],"pts":1,"why":"相加为二","tags":["加法"]}]}]}。s 先查 v_ai_subjects。p 全局唯一限英文数字_-，v 从1开始；note/groups/g可省。每卷1–400题，数组定序，id唯一，选择类 t=single/multi/tf，2–26个大写单字母选项，tf仅2，single 和 tf 一个答案，multi集合完全一致。pts正整数≤1000，tags非空去重。Markdown 代码围栏，数学 $...$ 或 $$...$$，JSON 中反斜线双写，货币美元转义；图表/流程图/结构图用 ```mermaid 围栏（Mermaid 语法，支持 flowchart、sequenceDiagram、classDiagram、stateDiagram-v2、erDiagram、gantt、pie、xychart-beta 柱线图；标签用引号包裹，避免 HTML）。禁在公开字段泄题。每批≤20卷，建议总计≤80KB，一个参数一条语句原子导入，失败按原文重试，跨请求独立。SELECT p,s,title,v,n,total FROM v_ai_paper_summary WHERE p IN (SELECT value FROM json_each(?))，参数为卷号数组JSON；逐卷核对再报告。

仅在用户要求发卷时执行。一次写多套时共用同一 papers 数组，重试必须保留字段顺序和原始内容。


发布前按 subjects 的真实 s 定位学科，参考 v_ai_context 的 rules、progress 和已有 points.k。题目 tags 保存知识点名称，分类在 points.category 中维护。没有指定分类时允许未分类。每卷 JSON 上限 400000 字节。卷号使用新标识，已删除编号不复用。整卷分页是显示方式，不要把一份试卷按页面拆成多个编号。

## 通用填空题

t 为 fill 时省略 o，题干依次标 (1)、(2) 等。a 按空位排序，每个空位给一个可接受答案数组。每题 1–8 空，每空 1–8 个非空字符串，各不超过 120 字。去掉首尾普通空格，英文 A–Z 忽略大小写，其余逐字匹配，全部填对得分。单位、同义词或等价写法需明确列出，不自动做代数化简。修订答案不能改变空位数。示例
```json
{"id":"F1","t":"fill","stem":"(1) 栈遵循什么顺序？(2) 队列呢？","a":[["后进先出","LIFO"],["先进先出","FIFO"]],"pts":2,"why":"栈从同一端进出，队列从不同端进出。","tags":["栈与队列"]}
```
