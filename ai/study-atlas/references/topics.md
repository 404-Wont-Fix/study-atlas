# 知识点分类与错题

**HTTP 直连**（根路径 /api/ai） GET /catalog、GET /mistakes 查目录。GET /shelf?section=mastery&s=... 查询知识点，section=errors 查询待巩固项。用户明确要求归类时 POST /category，发送 s、k、category。按 more 分页。

**Cloudflare 插件及共用规则**

先查学科 s。知识点以 (s,k) 唯一定位，标签 k 不等于章节 category。
查询目录用 SELECT category,count(*) FROM points WHERE s=? GROUP BY category。空分类显示为「未分类」。按学科和类别查询 v_ai_mastery，先取 k,n,good,guesses,unknowns,streak,goal，按需 LIMIT 10 OFFSET ?。streak 依赖已有确认记录，不能把未标记猜测的正确答案当成已确认通过。

用户可在「知识点 → 学科 → 归类」选择或输入章节。明确授权整理时，只更新指定项 UPDATE points SET category=? WHERE s=? AND k=?，读回核对，不覆盖无关分类，不重写旧试卷标签。

错题本含主动不会、猜对、猜错、漏答和正常答错。按学科执行 SELECT id,p,i,q,c,earned,chosen,tags FROM v_ai_errors WHERE s=? ORDER BY created DESC,id,i LIMIT 10 OFFSET ?。一题多次提交分别计数。只在需要讲解时按 id 和 i 查题干与参考答案，详见 review.md。
