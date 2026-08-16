/**
 * Browser-side API client for the /api/dsh-knowledge route family — plain
 * same-origin fetch, the only data access path the panel uses.
 */

import { KB_API, type KbEntry } from '../protocol.ts'

/** Error carrying the route's JSON error message. */
export class KbApiError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'KbApiError'
  }
}

/** Parse a JSON response or throw a KbApiError. */
async function readJson<T>(response: Response): Promise<T> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new KbApiError(`HTTP ${response.status}: invalid JSON response`)
  }
  if (!response.ok) {
    const message = typeof body === 'object' && body !== null && typeof (body as { error?: unknown }).error === 'string'
      ? (body as { error: string }).error
      : `HTTP ${response.status}`
    throw new KbApiError(message)
  }
  return body as T
}

/** Query-string helper. */
function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, value)
  }
  const text = search.toString()
  return text === '' ? '' : '?' + text
}

/** The browser half's only data entry point. */
export class KbApi {
  async list(path?: string): Promise<KbEntry[]> {
    const response = await fetch(KB_API.list + query({ path }))
    const body = await readJson<{ files: KbEntry[] }>(response)
    return body.files
  }

  async read(path: string): Promise<string> {
    const response = await fetch(KB_API.read + query({ path }))
    const body = await readJson<{ content: string }>(response)
    return body.content
  }

  async write(path: string, content: string): Promise<void> {
    const response = await fetch(KB_API.write, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path, content }),
    })
    await readJson<{ ok: boolean }>(response)
  }

  async rename(path: string, name: string): Promise<void> {
    const response = await fetch(KB_API.rename, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path, name }),
    })
    await readJson<{ ok: boolean }>(response)
  }

  async remove(path: string): Promise<void> {
    const response = await fetch(KB_API.delete + query({ path }), { method: 'DELETE' })
    await readJson<{ ok: boolean }>(response)
  }

  /** Extract a .docx to preview HTML. */
  async preview(path: string): Promise<string> {
    const response = await fetch(KB_API.preview + query({ path }))
    const body = await readJson<{ html: string }>(response)
    return body.html
  }

  /** Raw (inline/attachment) URL for one file. */
  rawUrl(path: string): string {
    return KB_API.raw + query({ path })
  }

  /** Upload raw bytes (binary files: docx/pdf/images/...). */
  async upload(path: string, data: ArrayBuffer): Promise<void> {
    const response = await fetch(KB_API.upload + query({ path }), {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: data,
    })
    await readJson<{ ok: boolean }>(response)
  }
}
