/**
 * dsh-knowledge — host half. Mounts the knowledge-base file store rooted at
 * D:\\npm\\dsh-data\\knowledge (configurable), the /api/dsh-knowledge route
 * family, the agent tools (kb_list / kb_read / kb_write), and a system-prompt
 * announcement so every agent knows it can co-edit the knowledge files with
 * the user. The browser half (./client) renders the sidebar entry and panel.
 */

import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import z from '@deepseek-ai/schemastery'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-tools'
import { makeRoutes } from './routes.ts'
import { KbStore } from './store.ts'
import { kbListTool, kbReadTool, kbWriteTool } from './tools.ts'

/** Stable cordis plugin name. */
export const name = 'knowledge'

/** Services required before the knowledge surfaces can mount. */
export const inject = ['webServer', 'tools', 'systemPrompt']

/** Default knowledge root: <dsh home>/knowledge (portable across machines). */
export function defaultRootDir(): string {
  return join(resolveDshHome(), 'knowledge')
}

/** Plugin config. */
export interface Config {
  /** Knowledge root directory (absolute path). */
  rootDir?: string
  /** Announce the plugin to agents (system-prompt section). */
  announceToAgent?: boolean
  /** Master switch for the plugin (routes, tools, prompt section). */
  enabled?: boolean
}

export const Config: z<Config> = z.object({
  rootDir: z.string().required(false),
  announceToAgent: z.boolean().default(true),
  enabled: z.boolean().default(true),
})

/** Order of the announcement section within the tool-guidance band. */
const SECTION_ORDER = 150

/** Model-facing announcement: plugin presence, capabilities, and limits. */
export function knowledgeGuidance(rootDir: string): string {
  return `本机已安装 dsh-knowledge 插件（个人知识库）：左侧栏「知识库」入口；数据目录 ${rootDir}（Markdown 为主，可用子文件夹分类）。能力：kb_list 列出文件、kb_read 读取文件内容、kb_write 新建/更新文件（父目录自动创建、内容整文件提交）；GUI 面板可浏览/新建/编辑/重命名/删除。协作约定：用户提到「知识库 / 笔记 / 学习资料 / 把XX记下来 / 复习」时即指本插件；知识库是用户与你共同维护的文件集合，编辑前先用 kb_read 读取当前内容，更新时保留用户的原有结构与措辞。限制：所有操作限定在知识库根目录内（路径含 .. 会被拒绝）。`
}

/**
 * Mount the knowledge routes, tools, and announcement.
 * @param ctx - host plugin context carrying webServer/tools/systemPrompt.
 * @param config - resolved plugin config.
 */
export function apply(ctx: Context, config?: Config): void {
  const rootDir = (config?.rootDir ?? '').trim() || defaultRootDir()
  const store = new KbStore(rootDir)
  void store.ensureRoot().catch(() => { /* first-use laziness: routes surface errors per request */ })

  // The /api/dsh-knowledge route family.
  const routes = makeRoutes(store)
  let disposeRoutes: (() => void) | undefined

  // Agent tools.
  const tools = [kbListTool(store), kbReadTool(store), kbWriteTool(store)]
  let disposeTools: (() => void) | undefined

  // System-prompt announcement.
  let disposeSection: (() => void) | undefined

  const sync = (): void => {
    if (disposeSection !== undefined) { disposeSection(); disposeSection = undefined }
    if (disposeRoutes !== undefined) { disposeRoutes(); disposeRoutes = undefined }
    if (disposeTools !== undefined) { disposeTools(); disposeTools = undefined }
    const enabled = config?.enabled ?? true
    if (!enabled) return
    if (config?.announceToAgent ?? true) {
      disposeSection = ctx.systemPrompt.section({
        name: 'plugin:dsh-knowledge',
        order: SECTION_ORDER,
        text: knowledgeGuidance(rootDir),
      })
    }
    disposeRoutes = ctx.effect(
      () => {
        const disposers = routes.map(route => ctx.webServer.register(route))
        return () => { for (const dispose of disposers) dispose() }
      },
      'dsh-knowledge: routes',
    )
    disposeTools = ctx.effect(
      () => {
        const disposers = tools.map(tool => ctx.tools.register(tool))
        return () => { for (const dispose of disposers) dispose() }
      },
      'dsh-knowledge: tools',
    )
  }

  sync()
}
