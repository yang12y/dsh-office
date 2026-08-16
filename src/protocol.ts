/**
 * Wire contract between the host half (routes.ts / store.ts) and the browser
 * half (client/api.ts). Pure types + the API path constants — imported by
 * both halves, bundled into each, no runtime identity to share.
 */

/** One knowledge-base entry (file or folder). */
export interface KbEntry {
  /** Display name (basename). */
  name: string
  /** Relative path from the knowledge root, '/' separated; '' = root. */
  path: string
  isDir: boolean
  /** Bytes (0 for directories). */
  size: number
  /** Unix-ms mtime. */
  mtime: number
}

/** The /api/dsh-knowledge route family (exact paths). */
export const KB_API = {
  list: '/api/dsh-knowledge/list',
  read: '/api/dsh-knowledge/read',
  write: '/api/dsh-knowledge/write',
  rename: '/api/dsh-knowledge/rename',
  delete: '/api/dsh-knowledge/delete',
  raw: '/api/dsh-knowledge/raw',
  upload: '/api/dsh-knowledge/upload',
  preview: '/api/dsh-knowledge/preview',
} as const
