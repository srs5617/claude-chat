# 苏苏的Claude

本地优先的网页聊天壳。直接运行静态服务即可预览，聊天记录和设置保存在当前浏览器。

## 本地预览

```powershell
node server.mjs
```

打开 `http://127.0.0.1:4173`。

## 已有功能

- 移动端 PWA 界面
- 开屏、首页、侧边栏、设置页、模型选择弹窗
- 自定义应用名、桌面图标、开屏语和随机开屏
- 字号选择、内置字体切换、自定义 TTF 字体上传
- 普通对话本地保存
- 私密对话不落盘
- OpenAI-compatible `/chat/completions` 接口配置
- 多 API 配置保存、切换和 `/models` 模型列表获取
- 流式回复解析
- 文本文件附加到下一条消息
- 历史导入、导出、清空
- 明暗色和系统外观

## 部署到 Vercel

1. 新建 GitHub 仓库，把本目录文件推上去。
2. 在 Vercel 里选择该仓库导入。
3. Framework Preset 选择 `Other`。
4. Build Command 留空。
5. Output Directory 留空或填 `./`。
6. 部署完成后，用 Safari/Chrome 打开站点并添加到主屏幕。

项目已包含 `vercel.json`，静态页面可以直接部署。`api/chat.js` 是可选代理接口：如果某个模型接口在浏览器直连时被 CORS 拦住，就在 App 设置里打开 `Vercel proxy`。

代理有两种用法：

- 在设置里填写 endpoint 和 API Key，代理会从你的 Vercel 域名转发请求。
- 或者在 Vercel Project Settings 里添加环境变量 `OPENAI_BASE_URL` 和 `OPENAI_API_KEY`，然后设置里只保留模型名并打开代理。

## API 和模型

设置页的 API 区块可以保存多个接口。填好接口名称、endpoint、API Key 后点“保存”，再点“获取模型”，应用会读取 OpenAI-compatible `/models` 列表。Models 区块里的真实模型 ID 会从所有已获取过的接口中选择。

如果直连获取模型失败，多半是浏览器 CORS 限制。部署到 Vercel 后打开 `Vercel proxy`，再重新获取模型。

## 字体

内置字体来自 `fonts/` 文件夹：DM Sans、Plus Jakarta Sans、Lora、Newsreader、Source Serif 4。也可以在设置页上传 `.ttf` 字体，字体文件会保存在当前浏览器本地。

导出数据默认不包含 API Key。
