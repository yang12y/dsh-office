/**
 * The /api/dsh-knowledge route family: list, read, write, rename, delete —
 * all rooted at the knowledge directory with a loopback-only trust fence
 * (mirrors the sibling plugins) and per-request path-traversal rejection.
 */

import { stat } from 'node:fs/promises'
import mammoth from 'mammoth'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { basename } from 'node:path'
import type { WebRoute } from '@deepseek-ai/dsh-host-webserver'
import { KB_API } from './protocol.ts'
import { errorMessage, type KbStore } from './store.ts'

/** Cap on JSON request bodies (markdown notes; generous but bounded). */
const MAX_JSON_BODY_BYTES = 8 * 1024 * 1024

/** Loopback check plus browser same-origin markers (sibling-plugin fence). */
function isLoopbackRequest(request: IncomingMessage): boolean {
  const address = request.socket.remoteAddress
  if (address !== '127.0.0.1' && address !== '::1' && address !== '::ffff:127.0.0.1') return false
  const host = request.headers.host
  if (typeof host !== 'string') return false
  let hostUrl: URL
  try {
    hostUrl = new URL(`http://${host}`)
  } catch {
    return false
  }
  if (hostUrl.hostname !== '127.0.0.1' && hostUrl.hostname !== 'localhost' && hostUrl.hostname !== '[::1]') return false
  if (request.headers['sec-fetch-site'] === 'cross-site') return false
  const origin = request.headers.origin
  if (origin === undefined) return true
  try {
    return new URL(origin).host === hostUrl.host
  } catch {
    return false
  }
}

/** One JSON response. */
function writeJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'referrer-policy': 'no-referrer' })
  res.end(payload)
}

/** Read a JSON request body (undefined when too large or unparseable). */
async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown> | undefined> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = chunk as Buffer
    size += buffer.length
    if (size > MAX_JSON_BODY_BYTES) return undefined
    chunks.push(buffer)
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    return typeof parsed === 'object' && parsed !== null ? parsed as Record<string, unknown> : undefined
  } catch {
    return undefined
  }
}

/** URL query helper (first value, decoded). */
function queryParam(url: URL, name: string): string | undefined {
  const value = url.searchParams.get(name)
  return value === null ? undefined : value
}

/** Cap on raw upload bodies (docx/pdf/images are small; generous bound). */
const MAX_UPLOAD_BYTES = 256 * 1024 * 1024

/** Content types by extension (browser preview support). */
const MIME: Record<string, string> = {
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.zip': 'application/zip',
}

/** Extensions the browser can show inline. */
const INLINE = new Set(['.md', '.txt', '.json', '.html', '.csv', '.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'])

/** Lowercased extension of a file name. */
function extOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot).toLowerCase()
}

/** Build every /api/dsh-knowledge route (exact paths). */
export function makeRoutes(store: KbStore): WebRoute[] {
  /** Guard helper: fence + method check. */
  const guard = (req: IncomingMessage, res: ServerResponse, method: string): boolean => {
    if (!isLoopbackRequest(req)) {
      writeJson(res, 403, { error: 'forbidden: loopback-only' })
      return false
    }
    if (req.method !== method) {
      writeJson(res, 405, { error: `method not allowed: ${req.method}` })
      return false
    }
    return true
  }

  return [
    {
      kind: 'exact',
      path: KB_API.list,
      handler: async (req, res) => {
        if (!guard(req, res, 'GET')) return
        const url = new URL(req.url ?? '/', 'http://localhost')
        try {
          const files = await store.list(queryParam(url, 'path') ?? '')
          writeJson(res, 200, { files })
        } catch (error) {
          writeJson(res, 400, { error: errorMessage(error) })
        }
      },
    },
    {
      kind: 'exact',
      path: KB_API.read,
      handler: async (req, res) => {
        if (!guard(req, res, 'GET')) return
        const url = new URL(req.url ?? '/', 'http://localhost')
        const path = queryParam(url, 'path') ?? ''
        try {
          const content = await store.read(path)
          writeJson(res, 200, { path, content })
        } catch (error) {
          writeJson(res, 400, { error: errorMessage(error) })
        }
      },
    },
    {
      kind: 'exact',
      path: KB_API.write,
      handler: async (req, res) => {
        if (!guard(req, res, 'PUT')) return
        const body = await readJsonBody(req)
        const path = typeof body?.path === 'string' ? body.path : ''
        const content = typeof body?.content === 'string' ? body.content : ''
        try {
          await store.write(path, content)
          writeJson(res, 200, { ok: true })
        } catch (error) {
          writeJson(res, 400, { error: errorMessage(error) })
        }
      },
    },
    {
      kind: 'exact',
      path: KB_API.rename,
      handler: async (req, res) => {
        if (!guard(req, res, 'POST')) return
        const body = await readJsonBody(req)
        const path = typeof body?.path === 'string' ? body.path : ''
        const name = typeof body?.name === 'string' ? body.name : ''
        try {
          await store.rename(path, name)
          writeJson(res, 200, { ok: true })
        } catch (error) {
          writeJson(res, 400, { error: errorMessage(error) })
        }
      },
    },
    {
      kind: 'exact',
      path: KB_API.delete,
      handler: async (req, res) => {
        if (!guard(req, res, 'DELETE')) return
        const url = new URL(req.url ?? '/', 'http://localhost')
        const path = queryParam(url, 'path') ?? ''
        try {
          await store.remove(path)
          writeJson(res, 200, { ok: true })
        } catch (error) {
          writeJson(res, 400, { error: errorMessage(error) })
        }
      },
    },
    {
      kind: 'exact',
      path: KB_API.preview,
      handler: async (req, res) => {
        if (!guard(req, res, 'GET')) return
        const url = new URL(req.url ?? '/', 'http://localhost')
        const path = queryParam(url, 'path') ?? ''
        try {
          if (extOf(path) !== '.docx') {
            writeJson(res, 415, { error: 'preview supported for .docx only' })
            return
          }
          const buffer = await store.readBuffer(path)
          const result = await mammoth.convertToHtml({ buffer })
          writeJson(res, 200, { path, html: result.value })
        } catch (error) {
          writeJson(res, 400, { error: errorMessage(error) })
        }
      },
    },
    {
      kind: 'exact',
      path: KB_API.raw,
      handler: async (req, res) => {
        if (!guard(req, res, 'GET')) return
        const url = new URL(req.url ?? '/', 'http://localhost')
        const path = queryParam(url, 'path') ?? ''
        try {
          const { size, mtimeMs } = await stat(store.resolve(path))
          const body = await store.readBuffer(path)
          const ext = extOf(path)
          const type = MIME[ext] ?? 'application/octet-stream'
          const inline = INLINE.has(ext)
          const name = basename(path)
          const encoded = encodeURIComponent(name)
          // Header values must stay ASCII: raw CJK in filename= throws
          // ERR_INVALID_CHAR from node:http. filename* carries the real
          // (percent-encoded) name; the ASCII fallback covers legacy clients.
          const asciiFallback = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '')
          const disposition = inline
            ? `inline; filename*=UTF-8''${encoded}`
            : `attachment; filename*=UTF-8''${encoded}${asciiFallback === '' ? '' : `; filename="${asciiFallback}"`}`
          res.writeHead(200, {
            'content-type': type,
            'content-length': size,
            'content-disposition': disposition,
            'referrer-policy': 'no-referrer',
            'cache-control': 'no-cache',
          })
          res.end(body)
        } catch (error) {
          writeJson(res, 400, { error: errorMessage(error) })
        }
      },
    },
    {
      kind: 'exact',
      path: KB_API.upload,
      handler: async (req, res) => {
        if (!guard(req, res, 'POST')) return
        const url = new URL(req.url ?? '/', 'http://localhost')
        const path = queryParam(url, 'path') ?? ''
        const chunks: Buffer[] = []
        let size = 0
        try {
          for await (const chunk of req) {
            const buffer = chunk as Buffer
            size += buffer.length
            if (size > MAX_UPLOAD_BYTES) {
              writeJson(res, 413, { error: 'upload too large (max 256 MB)' })
              return
            }
            chunks.push(buffer)
          }
          await store.writeBuffer(path, Buffer.concat(chunks))
          writeJson(res, 200, { ok: true })
        } catch (error) {
          writeJson(res, 400, { error: errorMessage(error) })
        }
      },
    },
  ]
}
