# 读取学科与进度

SELECT * FROM v_ai_context WHERE s=?; SELECT k,category,learned,n,good,guesses,unknowns,streak,goal FROM v_ai_mastery WHERE s=? ORDER BY last DESC LIMIT 20; SELECT * FROM v_ai_statistics WHERE s=?; SELECT * FROM history WHERE s=? ORDER BY seq DESC LIMIT 5。待复测查 tasks JOIN attempts USING(id)。课程进度只据已确认事实。新学科 INSERT INTO subjects(s,name,rules,goal) VALUES(?,?,?,?) ON CONFLICT(s) DO NOTHING，读回核对。goal 为独立通过目标轮数。


