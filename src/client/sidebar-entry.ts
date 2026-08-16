/**
 * Sidebar entry injection (sibling-plugin pattern): the entry row is injected
 * between the shell's New Session button and the workspace browser, with a
 * MutationObserver self-healing any displacement by React re-renders.
 */
import type { PanelController } from './panel/controller.ts'
import { tt } from './panel/helpers.ts'
import css from './panel/panel.module.css'

/** Stable data attribute identifying the injected entry row. */
export const ENTRY_SELECTOR = '[data-dsh-knowledge-entry]'

/** Inline icon (matches the shell's 16px nav-icon look): an open book glyph. */
const ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3.2c-1.5-1-3.4-1.3-5.4-.9v9.4c2-.4 3.9-.1 5.4.9 1.5-1 3.4-1.3 5.4-.9V2.3c-2-.4-3.9-.1-5.4.9z"/><path d="M8 3.2v9.4"/><path d="M2.6 5.5v7"/><path d="M13.4 5.5v7"/></svg>'

/** Find the sidebar shell root element, or undefined while not yet mounted. */
function sidebarRoot(): HTMLElement | undefined {
  const column = document.querySelector<HTMLElement>('[data-pane="sidebar"], [class*="sidebarCol"]')
  if (column === null) return undefined
  const logoOwner = column.querySelector<HTMLElement>('[class*="logoRow"]')?.parentElement
  return logoOwner ?? (column.firstElementChild as HTMLElement | undefined)
}

/** The New Session button: nested in the logo row on current shells. */
function newSessionButton(root: HTMLElement): HTMLButtonElement | undefined {
  const nested = root.querySelector<HTMLButtonElement>('button[class*="newSession"]')
  if (nested !== null) return nested
  for (const child of root.children) {
    if (child.tagName === 'BUTTON') return child as HTMLButtonElement
  }
  return undefined
}

/** Build the entry row (a detached button; insert once the shell is up). */
function createEntry(controller: PanelController): HTMLButtonElement {
  const entry = document.createElement('button')
  entry.type = 'button'
  entry.dataset.dshKnowledgeEntry = ''
  entry.className = css.entry
  entry.setAttribute('aria-label', tt('entry.label'))
  entry.setAttribute('title', tt('entry.tooltip'))
  entry.innerHTML = '<span class="' + css.entryIcon + '">' + ICON + '</span><span class="' + css.entryLabel + '">' + tt('entry.label') + '</span>'
  entry.addEventListener('click', () => { controller.toggle() })
  return entry
}

/** Re-insert the entry after the New Session row (before the browser region). */
function placeEntry(root: HTMLElement | undefined, entry: HTMLButtonElement): boolean {
  if (root === undefined) return false
  const button = newSessionButton(root)
  if (button === undefined) return false
  if (entry.parentElement !== root) {
    const row = button.closest('[class*="logoRow"]')
    const base = (row !== null && row.parentElement === root) ? row : button
    const siblings = Array.from(root.children)
    const anchor = siblings.find((child) => child !== entry && child !== base && child.tagName === 'BUTTON' && child !== button && child.getAttribute('data-dsh-knowledge-entry') === null)
    const index = anchor === undefined ? siblings.indexOf(button) + 1 : siblings.indexOf(anchor)
    root.insertBefore(entry, siblings[index] ?? null)
    return true
  }
  return true
}

/** Keep the entry's active state in sync with the controller. */
function syncActive(entry: HTMLButtonElement, controller: PanelController): void {
  if (controller.getSnapshot().panelOpen) entry.setAttribute('data-active', '')
  else entry.removeAttribute('data-active')
}

/** Inject the sidebar entry and keep it in place across shell re-renders. */
export function mountSidebarEntry(controller: PanelController): () => void {
  const entry = createEntry(controller)
  const observer = new MutationObserver(() => { placeEntry(sidebarRoot(), entry) })
  observer.observe(document.body, { childList: true, subtree: true })
  const unsubscribe = controller.subscribe(() => syncActive(entry, controller))
  placeEntry(sidebarRoot(), entry)
  syncActive(entry, controller)
  return () => {
    observer.disconnect()
    unsubscribe()
    entry.remove()
  }
}
