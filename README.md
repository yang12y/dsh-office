# dsh-knowledge

📚 个人知识库插件（DeepSeek Harness Web GUI 左侧栏入口）—— 与你一起维护的笔记与学习资料。

> DeepSeek Harness（`dsh`）的 Web 插件：左侧栏「知识库」入口 + Agent 工具（kb_list / kb_read / kb_write），AI 与用户共同编辑同一批文件。

## ✨ 功能

| 能力 | 说明 |
| --- | --- |
| 📄 Markdown 笔记 | 浏览 / 新建 / 编辑 / 重命名 / 删除，支持子文件夹分类 |
| 🧜 Mermaid 图表 | .md 预览模式下 ```mermaid 代码块自动渲染成图表（流程图/时序图/甘特图等） |
| 📕 PDF | 浏览器原生内嵌预览（raw 路由伺服） |
| 📘 Word / 其他二进制 | 上传、下载打开；AI 侧用 docx_read / pdf_read 提取内容 |
| 🖼 图片 | 内嵌预览（png/jpg/gif/webp/svg） |
| ⬆️ 本地上传 | 面板一键上传任意文件到知识库 |
| 🤖 Agent 工具 | `kb_list` 列出文件 · `kb_read` 读取内容 · `kb_write` 新建/更新（父目录自动创建） |
| 🛡 安全 | 所有操作限定在知识库根目录内（路径含 `..` 被拒绝）；路由仅回环地址可访问 |

## 📁 数据目录

默认 `D:\npm\dsh-data\knowledge\`（Markdown 为主，可用子文件夹分类）。可在 cordis 配置中经 `rootDir` 修改。

## 🔧 从源码构建

```sh
pnpm install
pnpm build      # tsc + tsdown → lib/index.js（服务端）+ lib/client.js（浏览器端）
pnpm pack       # dsh-knowledge-0.1.1.tgz
```

## 📦 安装

```sh
dsh plugin --profile web add file:D:/path/to/dsh-knowledge-0.1.1.tgz
```

重启桌面端（DeepSeek Harness Desktop）后生效：
- 左侧栏出现「知识库」入口
- Agent 会话获得 kb_list / kb_read / kb_write 工具，并自动注入协作约定（系统提示通告）

## 🗺 架构

- **服务端（src/）**：KbStore 文件存储（路径越界防护）+ `/api/dsh-knowledge/*` 路由（list/read/write/rename/delete/raw/upload）+ Agent 工具 + 系统提示通告
- **客户端（src/client/）**：侧边栏入口（DOM 注入 + 自愈）+ 中心列面板（React），marked 渲染 markdown、mermaid 渲染图表
- 双面插件：`dsh.client` 声明使浏览器端经 `/plugins/dsh-knowledge/client.js` 自动加载

## 📄 License

Apache-2.0。UI/构建模式参考自 [dsh-web-ui](https://github.com/zhu1090093659/dsh-web-ui) 插件全家桶（Apache-2.0）。
