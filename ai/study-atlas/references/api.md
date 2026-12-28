# 拾页 API 5.0

数据协议 1.0。一个实例共用一个 D1。AI 每次选择 **Cloudflare 插件** 或 **HTTPS 直连**。插件模式按 [SKILL.md](../SKILL.md) 使用 D1，不调用下面的教学 API。直连模式无需 Cloudflare 账户权限。

## 配置直连
 
支持导入 OpenAPI 3.1 的客户端可使用 [openapi.json](../openapi.json)。自部署请先核对 servers 地址，密钥在客户端单独配置。

1. 打开网页「系统设置 → AI 接入方式 → 管理 AI 密钥 → 生成 AI 密钥」。完整值只显示一次，数据库只保存摘要。重新生成或撤销会立即使旧密钥失效。网页 Token 轮换与 AI 密钥独立。
2. 受信任客户端保存根地址 `https://api-study.tianjiaji.top/api/ai` 和密钥。自部署时替换为自己的后端。请求带 `Authorization: Bearer <AI_KEY>`，POST 再带 `Content-Type: application/json`。仅用 HTTPS，参数按 URL 编码。不要把密钥放在查询串、聊天、日志、源码或文档请求里。
3. 直连密钥前缀为 `sai_`，可读取所有学科、原题、答案及历史，允许加词、发卷、改档案、分类和重判。没有任意 SQL、删卷、提交作答、备份或改密钥权限。网页的 `sy1_` 与 Cloudflare API Token 均不能用作 AI 密钥。浏览器跨域还受 ORIGIN 限制，第三方集成建议通过服务端发请求。

## 从出卷到复盘

以下 Bash 示例从环境读取密钥。先在客户端安全配置 STUDY_AI_KEY。确认使用自己的实例和学科，POST 会真实发布一份试卷。

```bash
BASE=https://api-study.tianjiaji.top/api/ai
atlas() { curl -fsS -H "Authorization: Bearer ${STUDY_AI_KEY:?请先配置密钥}" -H 'Content-Type: application/json' "$@"; }
atlas "$BASE/check"
atlas "$BASE/subjects"
atlas "$BASE/context?s=ds"
atlas "$BASE/publish" --data-binary @- <<'JSON'
{"schema":"1.0","papers":[{"p":"STACK-001","s":"ds","v":1,"title":"栈的基础","type":"专项","q":[{"id":"Q1","t":"single","stem":"栈的出栈遵循哪种顺序？","o":{"A":"后进先出","B":"先进先出"},"a":["A"],"pts":1,"why":"入栈和出栈都在栈顶进行。","tags":["栈"]}]}]}
JSON
atlas "$BASE/papers?p=STACK-001"
# 在网页完成交卷后再继续
atlas "$BASE/attempts?p=STACK-001"
ID='把这里换成返回的 rows[0].id'
atlas "$BASE/answers?id=$ID&detail=1&i=0"
```

发布成功返回 `{"verified":true,"papers":[{"p":"STACK-001","s":"ds","v":1,"title":"栈的基础","n":1}]}`。相同卷号、版本和相同序列化内容重试不会重复发卷。字段顺序也应保持不变。修改内容要递增 v 并填写 reason。

## 教学读取

下表路径均相对于 `/api/ai`。列表按 offset 从 0 开始，请求下一页时保持过滤条件，使用返回的 next 数字。next 为 null 表示结束。/shelf 单独返回 more。

| GET | 说明 |
| --- | --- |
| /check | 返回 version |
| /subjects | 学科编号和名称，每页 20 |
| /context?s=ds | 单科档案，含 name、rules、progress、goal |
| /papers?s=ds&p=STACK-001 | 两个过滤条件均可省略。每卷最新版本摘要，每页 20 |
| /paper?p=STACK-001&v=1 | 指定卷号，默认最新版。含标准答案和解析，每页 10 题，可用 i 指定单题。q 是本页数组，groups 只含本页引用，n 为总题量 |
| /attempts?p=STACK-001 | 按提交倒序，每页 20。可组合 s、p、id。没有记录时 rows 为空 |
| /answers?id=提交ID | 默认 30 题，仅作答摘要。weak=1 只取失分或猜测，i 从 0 起，detail=1 每页 10 题，增加 question 和 material |
| /mistakes、/catalog | 分别返回按学科的待巩固数、按学科和章节的知识点数 |
| /report?s=ds | totals、trend、weak。省略 s 看全部学科 |
| /point?s=ds&k=栈 | 该知识点最近 40 条证据 |
| /shelf?section=errors&s=ds | section 为 errors、mastery、history、tasks，每页分别 5、6、7、3 条。前两项必须带 s。可传 q 搜索、type 筛选状态或分类。history 的 type 为 YYYY-MM-DD，tz 为本地相对 UTC 的分钟偏移。返回 rows 与 more，下页 offset 加页长 |
| /folio、/study/plan、/meta/learning | 6.0 词汇：/folio 返回词条、九项能力与 mastery；/study/plan 返回今日计划；/meta/learning 返回能力目录。size 1–40 |
| /skills?id=词条ID&smart=1、/phrases、/forms?id=词条ID | 分能力明细、短语列表/练习资料、词形关系。旧 /skills 仍返回 legacy skill_totals |

作答字段 i 是从 0 开始的题目序号，q 是题目 ID，chosen 是作答数组，earned 为所得分，original 为原判分。c 为 guessed 表示猜测，unknown 表示主动不会，unmarked 且空数组表示漏答。未标记不等于确认掌握。详见 [复盘](review.md)。

## 教学写入

| POST | JSON 与约束 |
| --- | --- |
| /publish | 见上方示例和 [发布格式](publish.md)。每批 1–20 卷，同批卷号不得重复，每卷 1–400 题，单卷不超过 400000 字节。整批最多 512 KiB，任意一卷校验失败则整批写入失败 |
| /subject | 新建示例 `{"name":"摄影","rules":"只考曝光","progress":"第一课","goal":2}`。返回 s。更新时附已有 s 并提交全部四个字段，先 GET /context 保留未改字段。名称最长 40，规则和进度各 3000，目标 1–99 |
| /category | `{"s":"ds","k":"栈","category":"线性结构"}`。只更新已有知识点，空字符串取消分类 |
| /regrade | 仅获明确授权并已发布修订版后使用。传 id、revision、reason 和 confirm=true。只适用于答案或解析修订，保留原始作答。先读 [重判](revise.md) |

除发卷外，POST 上限 128 KiB。错误体为 `{"error":"原因"}`。400 参数错误，401 凭证无效，403 无权限或跨域来源不允许，404 未找到，409 冲突，413 内容过大，422 试卷校验失败，429 请求过快，500 服务异常。写入结果不明时先读回，不要从另一条通道补写。

## 网页接口

下列路径以 /api 为根，仅 /health 无需认证。其余仅用网页 Token。教学工具不应调用。

- GET /health、/check、/home、/paper?p=&v=、/history、/result?id=、/errors、/mastery、/point?s=&k=、/export?table=。
- GET /shelf、/catalog、/mistakes、/report，POST /subject、/category，供网页工作区使用。
- 6.0 词汇 GET /folio、/study/plan、/meta/learning、/skills?id=&smart=1、/phrases、/forms?id=；POST /phrases、/forms 仅网页 Token。AI 不代练、不提交学习进度。
- POST /attempt 提交 `{schema,id,p,v,seconds,answers:[{id,x,c,flag,pair?}]}`，id 为 UUID，答案按原题顺序。POST /rotate 使用空 JSON，立即轮换网页 Token。
- GET /ai-key 只查看创建时间。POST /ai-key 使用 `{"action":"generate"}` 或 `{"action":"revoke"}`。
- 网页专用 GET /subject-delete?s=学科编号 读取删除范围与 proof，POST /subject-delete 需 s、confirm（完整学科名）及 proof。POST /erase 仅删除指定试卷。删除入口分别在学科档案、试卷夹。数据变化时重新确认，禁止 AI 调用。

## 2.3 增补

AI 可通过 GET /words 和 POST /words 查词、批量添加，详见 [词库协议](words.md)。创建学科用 POST /subject，正文只需 name，更新则包含 s 和完整档案。GET /answers 返回 pair。题型见 [发卷说明](publish.md)。

网页专用路径相对于 /api，使用用户凭证。GET /words 支持 q、mode、offset，包含词条 id 和 example。POST /word 传 action=create、word、meaning、example。edit 还须 id、tries，改拼写需 reset=true。delete 传 id、tries 和精确拼写 confirm。编辑后重新查询新 id。POST /practice 由网页批量提交 batch（UUID）和 events（id、tries、input、blind），同批重试沿用原内容，409 需重新核对。AI 不允许调用这些写操作。GET /paper 的填空题只附 blanks 数量，作答 x 填有序字符串数组；可选 pair 仅用于猜测选择题。

fill 的 chosen 为按空位排序的输入数组，空串表示该空未答，[] 表示整题未答。标准答案 a 每项是该空可接受的答案列表。保留作答顺序，逐空讲解。选择题 c=guessed 时 pair 是可选的两个易混选项，与 chosen 分开。可读 grades.pair 或 v_ai_attempt_details.pair（JSON 文本），HTTP /answers 返回数组。没有 pair 时不要推断具体纠结项。猜对不记独立掌握。

## 3.0 增量接口

教学与网页共用 GET /calendar、GET /skills，见 [日历与统计](studio.md)。GET、POST /words 支持 [教学字段](words.md)。仅网页可传 bulk=1 每页 100 词。

以下写入均只允许网页凭证，路径相对 /api，正文为 JSON。

- POST /mark 传 day、on 布尔值。POST /plan 传 action=save、title、day、main 布尔值，编辑附 id。删除传 action=delete、id、title、day。
- POST /lesson 传 id、info 替换教学资料。POST /word-batch 传 action=delete、rows（1–50 个 id、word、tries 对象）、confirm（删除N个单词）。版本冲突返回 409。
- POST /training 传 batch（UUID）、kind 和 1–50 条 events，每条含 day、key、ok（0 或 1）、seconds（0–600）、可选 help。重试沿用相同批次。POST /practice 事件另支持 day、seconds、help、guess。交卷可附 days 对象按日记录秒数。音频不上传。

## 5.0 学习空间

网页与 AI 共用 GET /folio 和 GET /insights，详见 [folio.md](folio.md)。GET /insights 的 days 可取 7、28 或 90，s 为学科编号。返回 exams、types、clock、tools、points、words、hard、marks、hours、errors4、change4 等聚合记录。累计知识点按失分取前 80。GET /words?detail=1 增加 added、met、last、seen、rev 和 JSON 字符串 state。

仅网页 POST /api/folio。round 为整轮 UUID，batch 为每次保存的 UUID，events 为 1 至 250 个事件，每个包括 id、rev、base（原 tries）、kind、input、day、hour、at、seconds、可选 part、help、guess、study、skip、retry、error。选择题 input 传选中的英文，拼读传所选音素，拼写传复原整词。重试必须保留原始正文。409 表示批次冲突或版本已变更。AI 无提交权限。

GET /folio 摘要增加 newDone 和 recent。网页事件 kind 新增听音选义。仅网页端可提交，AI 两种通道的写词格式均不变。
