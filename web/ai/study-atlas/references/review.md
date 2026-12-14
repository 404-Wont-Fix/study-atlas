# 在 GPT 聊天中复盘

分析只在 GPT 聊天中进行。此流程仅查询，不写回分析、确认标记、进度或复测任务。按用户指定提交 ID 读取；只指定卷号时 SELECT id,p,v,revision,score,total,seconds,guesses,unknowns,missed,created FROM history WHERE p=? ORDER BY seq DESC LIMIT 1。按学科查询最近记录可改为 WHERE s=? ORDER BY seq DESC LIMIT 5。无记录时说明未交卷。SELECT i,q,chosen,c,flag,earned FROM grades WHERE id=? ORDER BY i。需要讲解时按 id 和 i 读取 v_ai_attempt_details.question，公共材料取一行 groups_md。unknown 是主动不会，guessed 按得分区分猜对和猜错，unmarked 空数组是漏答，其余为普通作答。不能将未标记等同于明确独立掌握。直接在聊天中讲解。仅在用户另外要求时按 publish 发布下一套卷。

