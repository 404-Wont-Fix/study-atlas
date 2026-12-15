# 修订与重判

**HTTP 直连**（根路径 /api/ai） GET /paper?p=...&v=... 按 next 取全并合并 q 和 groups，去掉 offset、n、next 元数据。版本加一并写 reason 后 POST /publish。只有用户明确要求重判才 POST /regrade，传 id、revision、reason 和 confirm=true，再 GET /attempts?id=... 核对。

**Cloudflare 插件及共用规则**

先读取原卷 SELECT doc FROM papers WHERE p=? AND v=?。沿用 p、s，v递增1，填写reason，按publish发布，禁止原地覆盖。若仅答案或解析纠错，经确认后逐次 INSERT INTO regrade(id,revision,reason) VALUES(?,?,?)。revision是新版本号。只允许其他题目字段和材料完全相同。核对 grades.original、earned 和 history.revision，新判分可按提交 ID 重新读取。禁止直接写 corrections、attempts 或 responses。
