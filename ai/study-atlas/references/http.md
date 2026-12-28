# HTTP 快速入口

本实例根地址 https://api-study.tianjiaji.top/api/ai 。自部署用已配置的根地址。只把 Authorization: Bearer 凭证交给受信任的预设后端。不要跟随跨域重定向，不把密钥发给文档网站或写进聊天。POST 使用 application/json。禁止执行 SQL。

1. 首次连接 GET /check，version 应为 1.0。GET /subjects 查真实 s。按需 GET /context?s=学科编号。
2. 发卷读 publish.md，POST /publish，核对 verified 和 papers。超时先 GET /papers?p=卷号，再决定是否按原文重试。
3. 批改读 review.md，GET /attempts?p=卷号 的 rows[0] 为最新提交。GET /answers?id=提交ID&weak=1 取薄弱项。需要原题时加 &detail=1&i=零基序号。
4. 返回 next 数字时传 offset=next，直到 next 为 null 或信息足够。/shelf 按 more 和固定页长翻页。401 检查客户端密钥，403 为越权，409 核对已有版本，429 退避。不能把连接失败当作空记录。

5. 英语查词、加词和复测读 words.md。授权建科 POST /subject 仅传 name 即可，核对返回的 s。

3.0 日历、考试和专项统计按需读 [studio.md](studio.md)。词条教学字段按需读 [words.md](words.md)。

5.0 词汇分项进度、到期顺序及学习统计按需读 [folio.md](folio.md)。
