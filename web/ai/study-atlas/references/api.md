# 拾页 API 1.1
Web https://study-atlas.pages.dev 仅托管静态文件。后端 https://api-study-atlas.pages.dev 绑定 D1。首次填后端根 URL 和个人应用 Token，验证通过后保存在当前浏览器 IndexedDB。设置可复制、清除或重新生成。切勿将凭证放进链接、日志、AI 提示词或第三方网站。
GET /api/health 公开，仅表明服务在线。其余接口需 Authorization: Bearer <应用 Token>。GET /api/check 验证连接和数据库版本。POST /api/rotate 需要空 JSON 对象，更新后其他设备原 Token 失效。仅用户显式操作轮换。精确来源 CORS；限流约60次/分钟/IP，POST 最大128 KiB。JSON 错误为 {error}。
下列路径均以 /api/ 开头。
GET home、paper?p=&v=、history、result?id=、errors、mastery、point?s=&k=、export?table=。列表 offset 从0起；history/errors 每页50，mastery及home试卷100，多取1条判断后续。point最近40次。export 按100条顺序分页，无试卷密钥。POST attempt {schema:"1.0",id:UUID,p,v,seconds,answers:[{id,x:["A"],c:"unmarked",flag:false}]} 必须与试卷顺序一致。猜测需选项，不会不得有选项。成功 {id}，409 冲突，401 需登录，429 限流。

