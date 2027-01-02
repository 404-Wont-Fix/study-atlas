# 拾页英语 · 朗读服务

## 开通与回退
1. 同步部署前后端。后端沿用 D1 绑定和已有 AI_SECRET，首次配置使用至少 16 位的随机机密。切勿覆盖正在加密其他服务密钥的 AI_SECRET。
2. 用所有者身份打开设置 → 朗读服务 → 按 Key 类型选择：普通 API（sk-，https://api.xiaomimimo.com/v1）或 Token Plan（	p-/	tp-，https://token-plan-cn.xiaomimimo.com/v1），两者不能混用。输入对应 Key，选模型，保存后试听。首次保存自动建立 speech_keys 表，密钥加密保存在后端，模型偏好由本机保存。共享同一后端的所有者设备共用服务密钥。
3. 默认浏览器。请求超过 15 秒、密钥错误、音频不可播放或缺少克隆样本会尝试浏览器语音，设备需有可用语音。主动停止和切换朗读会丢弃旧响应，不会补读。已发出的请求仍可能计费。
4. 拾页不持久化音频。每次在线朗读发送文本，克隆模式还会重复上传样本。按小米账户计费，不纳入站内文字 AI 预算。停用可切回浏览器，移除密钥会影响同一后端的其他设备。

## 三种请求
共用非流式 chat/completions。user 提供风格指令，assistant 提供实际朗读内容。情绪和口音属于提示，效果取决于服务。

| 模型后缀 | 专用输入 | 使用建议 |
| --- | --- | --- |
| tts | audio.voice 为预置 ID | 常规点读，短词优先 |
| tts-voicedesign | user 中描述声音，省略 voice，关闭 optimize_text_preview | 句子或角色对白，可填写“年轻、亲切、清晰的美式英语教师” |
| tts-voiceclone | audio.voice 为参考音频 Data URL | 仅使用本人或已获授权的 WAV、MP3，原文件最多 7500000 字节。刷新页面重新选择并确认 |

三者统一请求 WAV，读取 choices[0].message.audio.data，后端返回 audio 与 mime。浏览器释放临时播放地址。音素专项保留原有发音素材。

## 开发与验收
ui/settings/speech.tsx 管理设置，ui/lesson/speech.ts 负责跨模块播放和取消，backend/ai/speech.js 校验参数并调用服务。新增厂商时在后端注册适配器，隔离密钥和参数，归一化音频返回，补充前端配置与测试。不得把用户提供的 URL 当成上游地址。
运行 npm ci、npm run build、npm test。安装 Python Playwright 和 Chromium 后运行 python tests/speech-ui.py。测试使用本地模拟响应。上线前使用真实账号分别试听 apple 和 I like apples.，检查音色、慢速、切题停止、刷新后样本失效与回退。

