/**
 * Agent tools for the knowledge base: kb_list / kb_read / kb_write. These
 * let the agent co-edit the knowledge files with the user from any session —
 * the same store the web panel uses.
 */

import { defineTool } from '@deepseek-ai/dsh-tools'
import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import type { KbEntry } from './protocol.ts'
import type { KbStore } from './store.ts'

/** One text content block (the only render shape these tools emit). */
function text(value: string): ContentBlock[] {
  return [{ type: 'text', text: value }]
}

/** Render the entry list as a markdown table. */
function renderFiles(files: KbEntry[]): string {
  if (files.length === 0) return '（空）'
  const rows = files.map(file => [
    file.isDir ? '📁 ' + file.name : '📄 ' + file.name,
    file.path,
    file.isDir ? '-' : String(file.size),
    new Date(file.mtime).toISOString(),
  ].join(' | '))
  return ['名称 | 相对路径 | 大小(字节) | 修改时间', '--- | --- | --- | ---', ...rows].join('\n')
}

/** List the knowledge base (root or a subfolder). */
export function kbListTool(store: KbStore) {
  return defineTool({
    name: 'kb_list',
    description: '列出个人知识库（D:\\npm\\dsh-data\\knowledge）中的文件与文件夹。Triggers: 知识库、笔记、学习资料、查看学习文件。',
    parameters: {
      path: { type: 'string', description: '可选：子文件夹相对路径（空 = 根目录；文件夹用 / 分隔）。' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          files: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                name: { type: 'string', required: true },
                path: { type: 'string', required: true },
                isDir: { type: 'boolean', required: true },
                size: { type: 'integer', required: true },
                mtime: { type: 'integer', required: true },
              },
            },
          },
        },
      },
      render: (_args, value: { files?: KbEntry[] }) => text(renderFiles(value.files ?? [])),
    },
    async execute(args) {
      return { files: await store.list(args.path) }
    },
  })
}

/** Read one knowledge-base file. */
export function kbReadTool(store: KbStore) {
  return defineTool({
    name: 'kb_read',
    description: '读取个人知识库中的一个文件（Markdown 文本）并返回完整内容。Triggers: 读知识库/笔记、复习学习资料、查看笔记内容。',
    parameters: {
      path: { type: 'string', description: '文件相对路径，如 学习笔记.md 或 子文件夹/笔记.md（用 kb_list 查看可用路径）。', required: true },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          path: { type: 'string', required: true },
          content: { type: 'string', required: true },
        },
      },
      render: (_args, value: { path?: string; content?: string }) => text(`文件：${value.path ?? ''}\n\n${value.content ?? ''}`),
    },
    async execute(args) {
      const content = await store.read(args.path)
      return { path: args.path, content }
    },
  })
}

/** Create or update a knowledge-base file. */
export function kbWriteTool(store: KbStore) {
  return defineTool({
    name: 'kb_write',
    description: '新建或更新个人知识库中的一个文件（Markdown 为主），父目录自动创建。编辑前请先用 kb_read 读取现有内容；内容以完整文件内容提交。Triggers: 把笔记存进知识库、更新学习资料、记下要点。',
    parameters: {
      path: { type: 'string', description: '文件相对路径，如 学习笔记.md 或 子文件夹/笔记.md（注意 .md 后缀）。', required: true },
      content: { type: 'string', description: '完整文件内容（utf-8 文本）。', required: true },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean', required: true },
          path: { type: 'string', required: true },
        },
      },
      render: (_args, value: { path?: string }) => text(`已写入知识库：${value.path ?? ''}`),
    },
    async execute(args) {
      await store.write(args.path, args.content)
      return { ok: true, path: args.path }
    },
  })
}
