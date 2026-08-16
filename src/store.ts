/**
 * The knowledge-base file store: every operation is rooted at one directory
 * (default D:\\npm\\dsh-data\\knowledge). Relative paths are normalized
 * ('\\' -> '/', no leading slashes) and '..' segments are rejected, so no
 * request can escape the root.
 */

import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve, sep } from 'node:path'
import type { KbEntry } from './protocol.ts'

/** Normalize a user-supplied relative path; throws on traversal attempts. */
export function normalizeRel(input: string): string {
  const clean = String(input ?? '').replace(/\\/g, '/').replace(/^\/+/, '')
  const parts = clean.split('/').filter(part => part !== '' && part !== '.')
  if (parts.some(part => part === '..')) throw new Error('路径不能包含 ..（知识库限定在根目录内）')
  return parts.join('/')
}

/** Error message extraction shared by routes. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

/** The file store behind the knowledge base. */
export class KbStore {
  constructor(private readonly root: string) {}

  /** Absolute path for a relative path, rejecting any escape from the root. */
  resolve(rel: string): string {
    return this.abs(rel)
  }

  /** Absolute path for a relative path, rejecting any escape from the root. */
  private abs(rel: string): string {
    const parts = normalizeRel(rel).split('/').filter(Boolean)
    const abs = resolve(this.root, ...parts)
    if (abs !== this.root && !abs.startsWith(this.root + sep)) {
      throw new Error('路径越界：知识库只能访问根目录内的文件')
    }
    return abs
  }

  /** Ensure the root exists (created at first use). */
  async ensureRoot(): Promise<void> {
    await mkdir(this.root, { recursive: true })
  }

  /** List one directory (sorted: folders first, then names). */
  async list(rel = ''): Promise<KbEntry[]> {
    const dir = this.abs(rel)
    const entries = await readdir(dir, { withFileTypes: true })
    const out: KbEntry[] = []
    for (const entry of entries) {
      const full = join(dir, entry.name)
      const s = await stat(full)
      const child = rel === '' ? entry.name : normalizeRel(rel) + '/' + entry.name
      out.push({
        name: entry.name,
        path: child,
        isDir: entry.isDirectory(),
        size: entry.isDirectory() ? 0 : s.size,
        mtime: Math.round(s.mtimeMs),
      })
    }
    out.sort((a, b) => (a.isDir === b.isDir ? a.name.localeCompare(b.name) : a.isDir ? -1 : 1))
    return out
  }

  /** Read a file's text content (utf8). */
  async read(rel: string): Promise<string> {
    return readFile(this.abs(rel), 'utf8')
  }

  /** Read a file's raw bytes (for serving / upload round-trips). */
  async readBuffer(rel: string): Promise<Buffer> {
    return readFile(this.abs(rel))
  }

  /** Write raw bytes (binary uploads: docx/pdf/images/...). */
  async writeBuffer(rel: string, data: Buffer): Promise<void> {
    const target = this.abs(rel)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, data)
  }

  /** Create or overwrite a file (parent directories are created). */
  async write(rel: string, content: string): Promise<void> {
    const target = this.abs(rel)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, content, 'utf8')
  }

  /** Rename one entry (new name must be a plain basename). */
  async rename(rel: string, name: string): Promise<void> {
    const clean = String(name ?? '').trim()
    if (clean === '' || clean === '.' || clean === '..' || clean.includes('/') || clean.includes('\\')) {
      throw new Error('文件名不合法')
    }
    const from = this.abs(rel)
    const to = join(dirname(from), clean)
    if (from === to) return
    await rename(from, to)
  }

  /** Delete a file or folder (recursive). */
  async remove(rel: string): Promise<void> {
    await rm(this.abs(rel), { recursive: true, force: true })
  }
}
