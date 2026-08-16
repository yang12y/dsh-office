/**
 * The knowledge-base panel: file list (folder navigation + upload) and
 * per-type views — text editor with markdown preview, native PDF and
 * image preview, and a download view for binary formats. All data flows
 * through KbApi.
 */
import { useEffect, useRef, useState } from 'react'
import { marked } from 'marked'
import type { KbEntry } from '../../protocol.ts'
import type { KbApi } from '../api.ts'
import { errorMessage, formatSize, formatTime, tt } from './helpers.ts'
import css from './panel.module.css'

/** Props for the panel (api only; the controller drives visibility externally). */
export interface KnowledgePanelProps {
  api: KbApi
}

type View =
  | { kind: 'list' }
  | { kind: 'edit'; path: string; name: string; content: string }
  | { kind: 'preview'; path: string; name: string; url: string; mode: 'pdf' | 'image' | 'binary' }

/** Extensions opened in the text editor. */
const TEXT_EXT = new Set(['.md', '.txt', '.json', '.yml', '.yaml', '.csv', '.log'])
/** Extensions previewed as images. */
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'])

function extOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot).toLowerCase()
}

/** Rendered markdown preview. */
function MarkdownPreview({ content, onError }: { content: string; onError?: (message: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [html, setHtml] = useState('')

  useEffect(() => {
    try {
      setHtml(marked.parse(content, { async: false, breaks: true }) as string)
    } catch (error) {
      onError?.(errorMessage(error))
    }
  }, [content]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={ref} className={css.markdown} dangerouslySetInnerHTML={{ __html: html }} />
}


/** Extracted Word body preview (served as HTML by the host). */
function DocxPreview({ path, api, onError }: { path: string; api: KbApi; onError?: (message: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [html, setHtml] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void (async () => {
      try {
        const value = await api.preview(path)
        if (!cancelled) setHtml(value)
      } catch (error) {
        if (!cancelled) onError?.(errorMessage(error))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [path]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className={css.binaryHint}>{tt('preview.loading')}</div>
  return (
    <div className={css.docxPreview}>
      <p className={css.docxNote}>{tt('preview.extracted')}</p>
      <div ref={ref} className={css.markdown} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  )
}

/** The panel component. */
export function KnowledgePanel({ api }: KnowledgePanelProps) {
  const [dir, setDir] = useState('')
  const [files, setFiles] = useState<KbEntry[]>([])
  const [error, setError] = useState<string | undefined>()
  const [status, setStatus] = useState<string | undefined>()
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [view, setView] = useState<View>({ kind: 'list' })
  const [draft, setDraft] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const refresh = async (): Promise<void> => {
    try {
      setFiles(await api.list(dir))
      setError(undefined)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }
  useEffect(() => { void refresh() }, [dir]) // eslint-disable-line react-hooks/exhaustive-deps

  const openEntry = async (entry: KbEntry): Promise<void> => {
    if (entry.isDir) {
      setDir(entry.path)
      return
    }
    const ext = extOf(entry.name)
    if (TEXT_EXT.has(ext)) {
      try {
        const content = await api.read(entry.path)
        setDraft(content)
        setShowPreview(false)
        setView({ kind: 'edit', path: entry.path, name: entry.name, content })
      } catch (cause) {
        setError(errorMessage(cause))
      }
      return
    }
    const url = api.rawUrl(entry.path)
    if (ext === '.pdf') setView({ kind: 'preview', path: entry.path, name: entry.name, url, mode: 'pdf' })
    else if (IMAGE_EXT.has(ext)) setView({ kind: 'preview', path: entry.path, name: entry.name, url, mode: 'image' })
    else setView({ kind: 'preview', path: entry.path, name: entry.name, url, mode: 'binary' })
  }

  const createFile = async (): Promise<void> => {
    const name = newName.trim()
    if (name === '') return
    const rel = dir === '' ? name : dir + '/' + name
    try {
      await api.write(rel, '')
      setNewName('')
      setCreating(false)
      setStatus(tt('edit.saved'))
      await refresh()
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  const save = async (): Promise<void> => {
    if (view.kind !== 'edit') return
    try {
      await api.write(view.path, draft)
      setStatus(tt('edit.saved'))
      setError(undefined)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  const rename = async (): Promise<void> => {
    const current = view.kind === 'edit' ? view : view.kind === 'preview' ? view : undefined
    if (current === undefined) return
    const name = window.prompt(tt('edit.rename'), current.name)
    if (name === null || name.trim() === '' || name.trim() === current.name) return
    try {
      await api.rename(current.path, name.trim())
      const next = current.path.split('/').slice(0, -1).concat(name.trim()).join('/')
      if (view.kind === 'edit') setView({ ...view, path: next, name: name.trim() })
      else if (view.kind === 'preview') setView({ ...view, path: next, name: name.trim(), url: api.rawUrl(next) })
      setStatus(tt('edit.saved'))
      await refresh()
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  const remove = async (): Promise<void> => {
    const current = view.kind === 'edit' ? view : view.kind === 'preview' ? view : undefined
    if (current === undefined) return
    if (!window.confirm(tt('edit.deleteConfirm', { name: current.name }))) return
    try {
      await api.remove(current.path)
      setView({ kind: 'list' })
      setStatus(undefined)
      await refresh()
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  const upLevel = (): void => {
    if (dir === '') return
    const parts = dir.split('/').filter(Boolean)
    setDir(parts.slice(0, -1).join('/'))
  }

  const onPickFile = async (file: File | undefined): Promise<void> => {
    if (file === undefined) return
    const name = file.name
    if (name === '') return
    const rel = dir === '' ? name : dir + '/' + name
    try {
      const data = await file.arrayBuffer()
      await api.upload(rel, data)
      setStatus(tt('edit.saved'))
      setError(undefined)
      await refresh()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      if (fileInputRef.current !== null) fileInputRef.current.value = ''
    }
  }

  // ---------------- edit view (text) ----------------
  if (view.kind === 'edit') {
    return (
      <div className={css.panel}>
        <div className={css.panelHeader}>
          <h2 className={css.panelTitle} title={view.path}>{view.name}</h2>
          <button className={css.button} onClick={() => { setShowPreview(!showPreview) }}>
            {showPreview ? tt('edit.edit') : tt('edit.preview')}
          </button>
          <button className={css.button} onClick={() => { setView({ kind: 'list' }); setStatus(undefined) }}>{tt('edit.back')}</button>
          {!showPreview && <button className={css.button} onClick={() => { void save() }}>{tt('edit.save')}</button>}
          <button className={css.button} onClick={() => { void rename() }}>{tt('edit.rename')}</button>
          <button className={css.buttonDanger} onClick={() => { void remove() }}>{tt('edit.delete')}</button>
        </div>
        {showPreview
          ? <div className={css.previewScroll}><MarkdownPreview content={draft} onError={setError} /></div>
          : (
            <textarea
              className={css.editor}
              value={draft}
              onChange={(event) => { setDraft(event.target.value); setStatus(undefined) }}
              spellCheck={false}
              placeholder="# 标题"
            />
          )}
        <div className={css.footer}>
          {status !== undefined && <span className={css.statusOk}>{status}</span>}
          {error !== undefined && <span className={css.statusError}>{error}</span>}
        </div>
      </div>
    )
  }

  // ---------------- preview view (pdf / image / binary) ----------------
  if (view.kind === 'preview') {
    return (
      <div className={css.panel}>
        <div className={css.panelHeader}>
          <h2 className={css.panelTitle} title={view.path}>{view.name}</h2>
          <a className={css.button} href={view.url} target="_blank" rel="noreferrer">{tt('file.open')}</a>
          <a className={css.button} href={view.url} download>{tt('file.download')}</a>
          <button className={css.button} onClick={() => { void rename() }}>{tt('edit.rename')}</button>
          <button className={css.buttonDanger} onClick={() => { void remove() }}>{tt('edit.delete')}</button>
          <button className={css.button} onClick={() => { setView({ kind: 'list' }); setStatus(undefined) }}>{tt('preview.back')}</button>
        </div>
        <div className={css.previewScroll}>
          {view.mode === 'pdf' && <iframe className={css.pdfFrame} src={view.url} title={view.name} />}
          {view.mode === 'image' && <img className={css.imagePreview} src={view.url} alt={view.name} />}
          {view.mode === 'binary' && extOf(view.name) === '.docx' && (
            <DocxPreview path={view.path} api={api} onError={setError} />
          )}
          {view.mode === 'binary' && extOf(view.name) !== '.docx' && (
            <div className={css.binaryHint}>
              <p>{tt('preview.binaryHint')}</p>
            </div>
          )}
        </div>
        <div className={css.footer}>
          {error !== undefined && <span className={css.statusError}>{error}</span>}
        </div>
      </div>
    )
  }

  // ---------------- list view ----------------
  return (
    <div className={css.panel}>
      <div className={css.panelHeader}>
        <h2 className={css.panelTitle}>{tt('panel.title')}</h2>
        <input
          ref={fileInputRef}
          className={css.hiddenInput}
          type="file"
          onChange={(event) => { void onPickFile(event.target.files?.[0]) }}
        />
        <button className={css.button} onClick={() => { fileInputRef.current?.click() }}>{tt('list.upload')}</button>
        <button className={css.button} onClick={() => { setCreating(true) }}>{tt('list.new')}</button>
        <button className={css.button} onClick={() => { void refresh() }} title={tt('list.refresh')}>↻</button>
      </div>
      {dir !== '' && (
        <div className={css.breadcrumb}>
          <button className={css.buttonSmall} onClick={upLevel}>{tt('list.up')}</button>
          <span className={css.breadcrumbPath}>/ {dir}</span>
        </div>
      )}
      {creating && (
        <div className={css.newRow}>
          <input
            className={css.newInput}
            value={newName}
            autoFocus
            placeholder={tt('list.newPlaceholder')}
            onChange={(event) => { setNewName(event.target.value) }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void createFile()
              if (event.key === 'Escape') { setCreating(false); setNewName('') }
            }}
          />
          <button className={css.buttonSmall} onClick={() => { void createFile() }}>✓</button>
          <button className={css.buttonSmall} onClick={() => { setCreating(false); setNewName('') }}>✕</button>
        </div>
      )}
      <div className={css.listHeader}>
        <span className={css.colName}>{tt('list.name')}</span>
        <span className={css.colSize}>{tt('list.size')}</span>
        <span className={css.colTime}>{tt('list.modified')}</span>
      </div>
      <div className={css.list}>
        {files.length === 0 && !creating && <div className={css.empty}>{tt('list.empty')}</div>}
        {files.map(entry => (
          <button
            key={entry.path}
            className={css.row}
            onClick={() => { void openEntry(entry) }}
            title={entry.path}
          >
            <span className={css.colName}>
              <span className={css.rowIcon}>{entry.isDir ? '📁' : '📄'}</span>
              <span className={css.rowName}>{entry.name}</span>
            </span>
            <span className={css.colSize}>{entry.isDir ? '-' : formatSize(entry.size)}</span>
            <span className={css.colTime}>{formatTime(entry.mtime)}</span>
          </button>
        ))}
      </div>
      <div className={css.footer}>
        {status !== undefined && <span className={css.statusOk}>{status}</span>}
        {error !== undefined && <span className={css.statusError}>{error}</span>}
      </div>
    </div>
  )
}
