-- A single statement confirms the snapshot and reuses the per-paper deletion guard.
CREATE VIEW IF NOT EXISTS subject_delete_preview AS
SELECT s,name,
 (SELECT count(*) FROM points k WHERE k.s=u.s) AS points,
 (SELECT count(DISTINCT p) FROM papers b WHERE b.s=u.s) AS papers,
 (SELECT count(*) FROM papers b WHERE b.s=u.s) AS versions,
 (SELECT count(*) FROM attempts a JOIN papers b USING(p,v) WHERE b.s=u.s) AS submissions,
 json_array(name,rules,progress,goal,updated,
 (SELECT json_group_array(json_array(p,v,created)) FROM (SELECT p,v,created FROM papers b WHERE b.s=u.s ORDER BY p,v)),
 (SELECT json_group_array(id) FROM (SELECT id FROM attempts a JOIN papers b USING(p,v) WHERE b.s=u.s ORDER BY id)),
 (SELECT json_group_array(json_array(k,category,learned)) FROM (SELECT k,category,learned FROM points t WHERE t.s=u.s ORDER BY k))) AS snapshot
FROM subjects u;
CREATE TRIGGER IF NOT EXISTS delete_subject_checked INSTEAD OF INSERT ON subject_delete_preview BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM subject_delete_preview WHERE s=NEW.s AND name=NEW.name AND snapshot=NEW.snapshot) THEN RAISE(ABORT,'subject changed') END;
 INSERT INTO erase_request(p,v,n,stamp)
 SELECT z.p,z.v,(SELECT count(*) FROM attempts a WHERE a.p=z.p),z.created FROM v_ai_paper_summary z WHERE z.s=NEW.s;
 DELETE FROM points WHERE s=NEW.s;
 DELETE FROM subjects WHERE s=NEW.s;
END;

INSERT INTO ai_help(topic,body) VALUES('desk','# 操作学习桌

左侧目录可收起，窄屏使用顶部导航。首页点学科卡打开对应试卷夹。整卷每页 10 题，操作栏固定，逐题和整卷可随时切换。成绩单每页 4 道解析，题号可以跨页定位。错题本先选学科，每页 5 条。知识点先选学科，再按类别筛选。统计的正确率含猜对，得分率按分值计算，优先复习按失分题次再按猜测次数排序。

删除试卷只由使用者在「试卷夹 → 删除」核对提示、输入卷号并确认。永久移除该编号所有版本、提交、逐题记录、任务、重判和本机相关草稿，学科与知识点保留，其他设备可能留有缓存。AI 不代为调用删除接口，不直接执行 DELETE 或操作 erase_request。已删除或找不到的卷子不推断作答、不自动重建、不复用旧卷号。

学科删除仅由使用者在「学科档案 → 删除学科」核对关联范围，输入或复制粘贴完整学科名后确认。将永久清除该学科档案、知识点、所有试卷和相关作答，保留审计记录。其他学科不受影响。不得通过 AI 或 SQL 代删，禁止操作 subject_delete_preview、erase_request。找不到学科时先查学科目录，不自动重建。
') ON CONFLICT(topic) DO UPDATE SET body=excluded.body;
