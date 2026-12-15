# 读取学科与进度

**HTTP 直连**（根路径 /api/ai） GET /subjects 查 s，再 GET /context?s=...。仅按需要追加 GET /attempts?s=...、GET /report?s=... 或 GET /shelf?section=mastery&s=...。不要猜测课程范围。

**Cloudflare 插件及共用规则**

SELECT * FROM v_ai_context WHERE s=?; SELECT k,category,learned,n,good,guesses,unknowns,streak,goal FROM v_ai_mastery WHERE s=? ORDER BY last DESC LIMIT 20; SELECT * FROM v_ai_statistics WHERE s=?; SELECT * FROM history WHERE s=? ORDER BY seq DESC LIMIT 5。待复测查 tasks JOIN attempts USING(id)。课程进度只据已确认事实。学科由用户自定义，先按 s 读取对应档案。新增或编辑读 subjects.md，知识点和错题分组读 topics.md。
