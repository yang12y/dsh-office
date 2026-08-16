# dsh-knowledge

📚 个人知识库插件（DeepSeek Harness Web GUI 左侧栏入口）—— 与你一起维护的笔记与学习资料。

> DeepSeek Harness（`dsh`）的 Web 插件：左侧栏「知识库」入口 + Agent 工具（kb_list / kb_read / kb_write），AI 与用户共同编辑同一批文件。

## ✨ 功能

| 能力 | 说明 |
| --- | --- |
| 📄 Markdown 笔记 | 浏览 / 新建 / 编辑 / 重命名 / 删除，支持子文件夹分类 |
| 🖥 渲染预览 | .md 笔记一键切换「预览」，渲染标题/列表/表格/代码块 |
| 📕 PDF | 浏览器原生内嵌预览（raw 路由伺服） |
| 📘 Word / 其他二进制 | 面板正文预览（mammoth 提取）+ 上传、下载打开；AI 侧用 docx_read / pdf_read 提取内容 |
| 🖼 图片 | 内嵌预览（png/jpg/gif/webp/svg） |
| ⬆️ 本地上传 | 面板一键上传任意文件到知识库 |
| 🤖 Agent 工具 | `kb_list` 列出文件 · `kb_read` 读取内容 · `kb_write` 新建/更新（父目录自动创建） |
| 🛡 安全 | 所有操作限定在知识库根目录内（路径含 `..` 被拒绝）；路由仅回环地址可访问 |

## 📁 数据目录

默认 `<DSH_HOME>/knowledge`（`DSH_HOME` 未设置时为 `~/.dsh/knowledge`）。可通过 cordis 配置改为任意目录：

```yaml
# profile 的 cordis.patch.yml
- insert:
    - id: knowledge
      name: 'dsh-knowledge'
      config:
        rootDir: 'C:/Users/me/我的知识库'
```

## 🔧 从源码构建

```sh
pnpm install
pnpm build      # tsc + tsdown → lib/index.js（服务端）+ lib/client.js（浏览器端）
pnpm pack       # 产出 dsh-knowledge-<版本>.tgz
```

## 📦 安装

```sh
# tarball 路径换成你本地的实际位置（相对路径即可）
dsh plugin --profile web add file:./dsh-knowledge-0.1.2.tgz
```

重启桌面端（DeepSeek Harness Desktop）后生效：
- 左侧栏出现「知识库」入口
- Agent 会话获得 kb_list / kb_read / kb_write 工具，并自动注入协作约定（系统提示通告）

> 依赖：dsh ≥ 0.1.0-rc.5；插件为双面 cordis 插件，浏览器端经 `dsh.client` 声明由 web 壳自动加载（`/plugins/dsh-knowledge/client.js`）。

## 🗺 架构

- **服务端（src/）**：KbStore 文件存储（路径越界防护）+ `/api/dsh-knowledge/*` 路由（list/read/write/rename/delete/raw/upload）+ Agent 工具 + 系统提示通告
- **客户端（src/client/）**：侧边栏入口（DOM 注入 + 自愈）+ 中心列面板（React），marked 渲染 markdown 预览
- 默认数据目录解析使用 `@deepseek-ai/dsh-home-paths`（跨机器可移植）

## 📄 License

Apache-2.0。UI/构建模式参考自 [dsh-web-ui](https://github.com/zhu1090093659/dsh-web-ui) 插件全家桶（Apache-2.0）。
