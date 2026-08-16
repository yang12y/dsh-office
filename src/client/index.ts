/**
 * Browser-half entry for the dsh-knowledge plugin — runs inside the dsh web
 * GUI. Registers locale dictionaries and mounts the two DOM surfaces: the
 * sidebar entry row (toggles the panel) and the knowledge panel in the
 * center column. Failure policy: DOM mounting problems are logged, never
 * thrown — an external plugin must not take the GUI down.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import { KbApi } from './api.ts'
import { en, zh, type KbKey } from './locales.ts'
import { mountPanel } from './mount.tsx'
import { PanelController } from './panel/controller.ts'
import { mountSidebarEntry } from './sidebar-entry.ts'

/** Locale namespace this plugin owns. */
const NS = 'dsh-knowledge'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** dsh-knowledge surface copy. */
    'dsh-knowledge': KbKey
  }
}

/** Required services (fiber inject waiting — the runtime must be up first). */
export const inject = ['slots', 'locale']

/** Type-only surface (export discipline: no value exports beyond the plugin contract). */
export type { KnowledgePanelProps } from './panel/KnowledgePanel.tsx'

/**
 * Mount the knowledge panel.
 * @param ctx - client root context (locale service).
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-knowledge: dictionaries')

  const controller = new PanelController()
  const api = new KbApi()
  const disposers: Array<() => void> = []
  try {
    disposers.push(mountSidebarEntry(controller))
    disposers.push(mountPanel(controller, api))
  } catch (error) {
    console.warn('[dsh-knowledge] mount failed:', error)
  }
  ctx.effect(() => () => {
    for (const dispose of disposers.splice(0)) dispose()
  }, 'dsh-knowledge: ui mounts')
}
