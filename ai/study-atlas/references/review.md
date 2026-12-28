# 在 GPT 聊天中复盘

**HTTP 直连**（根路径 /api/ai） GET /attempts?p=... 取最新提交或按指定 id 查询。GET /answers?id=...&weak=1 先看薄弱项，逐题复盘去掉 weak。按需加 detail=1 和 i=零基索引，题目在 question，材料在 material。chosen 已是数组。分析只在聊天中展示，不回传。

**Cloudflare 插件及共用规则**

分析只在 GPT 聊天中进行。此流程仅查询，不写回分析、确认标记、进度或复测任务。按用户指定提交 ID 读取；只指定卷号时 SELECT id,p,v,revision,score,total,seconds,guesses,unknowns,missed,created FROM history WHERE p=? ORDER BY seq DESC LIMIT 1。按学科查询最近记录可改为 WHERE s=? ORDER BY seq DESC LIMIT 5。无记录时说明未交卷。SELECT i,q,chosen,c,flag,earned FROM grades WHERE id=? ORDER BY i。需要讲解时按 id 和 i 读取 v_ai_attempt_details.question，公共材料取一行 groups_md。unknown 是主动不会，guessed 按得分区分猜对和猜错，unmarked 空数组是漏答，其余为普通作答。不能将未标记等同于明确独立掌握。直接在聊天中讲解。仅在用户另外要求时按 publish 发布下一套卷。


长卷先查 history，再用 SELECT i,q,c,chosen,earned FROM grades WHERE id=? AND (earned=0 OR c='guessed') ORDER BY i LIMIT 20 OFFSET ? 读取薄弱项。仅按需翻页，不把第一页当作全量。界面题号为 i+1。需核对材料时同取 v_ai_attempt_details 的 question 和 groups_md。若指定记录已删除或找不到，明确说明，不能改用另一张卷替代。

fill 的 chosen 为按空位排序的输入数组，空串表示该空未答，[] 表示整题未答。标准答案 a 每项是该空可接受的答案列表。保留作答顺序，逐空讲解。选择题 c=guessed 时 pair 是可选的两个易混选项，与 chosen 分开。可读 grades.pair 或 v_ai_attempt_details.pair（JSON 文本），HTTP /answers 返回数组。没有 pair 时不要推断具体纠结项。猜对不记独立掌握。
