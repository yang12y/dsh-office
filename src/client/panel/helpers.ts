/**
 * Shared panel helpers: active-dictionary pick (document-language based) and
 * a small error-message extractor. All copy stays in the locale dictionaries.
 */
import { en, t, zh, type KbKey } from '../locales.ts'

/** Template values accepted by the interpolator. */
export type TranslateValues = Record<string, string | number>

/** Active dictionary, picked by the document language at call time. */
export function dictionary(): Record<string, string> {
  const lang = typeof document !== 'undefined' ? document.documentElement.lang : 'zh'
  return lang.toLowerCase().startsWith('en') ? { ...en } : { ...zh }
}

/** Translate a key with optional {name} template params (current language). */
export function tt(key: KbKey, values?: TranslateValues): string {
  return t(dictionary(), key, values)
}

/** Human-readable error text from an unknown thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

/** Format a byte count. */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return tt('size.bytes', { value: bytes })
  if (bytes < 1024 * 1024) return tt('size.kib', { value: (bytes / 1024).toFixed(1) })
  return tt('size.mib', { value: (bytes / 1024 / 1024).toFixed(1) })
}

/** Format a unix-ms mtime as a local datetime string. */
export function formatTime(mtime: number): string {
  const date = new Date(mtime)
  if (Number.isNaN(date.getTime())) return ''
  const diff = Date.now() - mtime
  if (diff >= 0 && diff < 60_000) return tt('time.now')
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
