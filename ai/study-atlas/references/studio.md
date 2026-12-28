# 学习日历与能力记录

按北京时间 YYYY-MM-DD 解读。先查指定月份摘要，必要时按词条 id 取能力记录。没有日记录不能推断没学习。历史交卷按提交日统计，早期时长、背词和签到不补造。打卡允许手动取消，浏览不等于答对。

- HTTP 教学接口 GET /calendar?month=2026-12 返回 today、off（今日取消）、marks（全部有效打卡）、plans（全部计划，pinned 为主目标）、papers（当月分日分科）、clock（有效答题秒数）、tools（每日分项）。GET /skills?id=词条ID 取单词能力明细，省略 id 则按 next 传 offset，每页最多 100 项。
- D1 查询 SELECT day,kind FROM attendance WHERE day BETWEEN ? AND ?。考试用 SELECT e.title,e.day,p.id IS NOT NULL pinned FROM exam_plans e LEFT JOIN exam_pin p USING(id)。专项按需 SELECT kind,n,good,independent,last FROM skill_totals WHERE item=?，item 可用 studio_words.id、字母或音素。每日摘要 SELECT kind,count(*) n,sum(ok) good,sum(solo) solo,sum(seconds) seconds FROM study_events WHERE day=? GROUP BY kind。
- manual、makeup、auto 分别为手动、补签、自动。n 是练习次数，good 含提示后答对，solo 或 independent 是独立正确次数。拼写 fresh 表示首次接触。浏览类只报次数。不可由拼写推断听力或发音水平。不得代打卡、修改计划或提交成绩。

5.0 词汇分项进度、到期顺序及学习统计按需读 [folio.md](folio.md)。
