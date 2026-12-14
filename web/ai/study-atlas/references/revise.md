# 修订与重判

先读取原卷 SELECT doc FROM papers WHERE p=? AND v=?。沿用 p、s，v递增1，填写reason，按publish发布，禁止原地覆盖。若仅答案或解析纠错，经确认后逐次 INSERT INTO regrade(id,revision,reason) VALUES(?,?,?)。revision是新版本号。只允许其他题目字段和材料完全相同。核对 grades.original、earned 和 history.revision，新判分可按提交 ID 重新读取。禁止直接写 corrections、attempts 或 responses。


