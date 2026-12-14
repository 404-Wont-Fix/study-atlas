# 生成、发布并验证试卷

REST /d1/database/{uuid}/query 使用 {sql:"INSERT INTO publish(payload) VALUES(?)",params:[JSON.stringify(batch)]}。batch 示例 {"schema":"1.0","papers":[{"p":"M-01","s":"math","v":1,"title":"加法","type":"基础","note":"说明","groups":{"g1":"材料"},"q":[{"id":"1","g":"g1","t":"single","stem":"$1+1$","o":{"A":"2","B":"3"},"a":["A"],"pts":1,"why":"相加为二","tags":["加法"]}]}]}。s 先查 v_ai_subjects。p 全局唯一限英文数字_-，v 从1开始；note/groups/g可省。每卷1–200题，数组定序，id唯一，t=single/multi/tf，2–26个大写单字母选项，tf仅2，非multi一个答案，multi集合完全一致。pts正整数≤1000，tags非空去重。Markdown 代码围栏，数学 $...$ 或 $$...$$，JSON 中反斜线双写，货币美元转义。禁在公开字段泄题。每批≤20卷，建议总计≤80KB，一个参数一条语句原子导入，失败按原文重试，跨请求独立。SELECT p,s,title,v,n,total FROM v_ai_paper_summary WHERE p IN (SELECT value FROM json_each(?))，参数为卷号数组JSON；逐卷核对再报告。

仅在用户要求发卷时执行。一次写多套时共用同一 papers 数组，重试必须保留字段顺序和原始内容。

