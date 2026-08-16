/**
 * dsh-knowledge surface copy: zh is the key source, en mirrors every key.
 */

export const zh = {
  'entry.label': '知识库',
  'entry.tooltip': '个人知识库：与你一起维护的笔记与学习资料',
  'panel.title': '📚 知识库',
  'list.empty': '知识库是空的，点击「新建」创建第一篇笔记。',
  'list.new': '新建',
  'list.newPlaceholder': '文件名（如 学习笔记.md）',
  'list.refresh': '刷新',
  'list.up': '上级目录',
  'list.name': '名称',
  'list.size': '大小',
  'list.modified': '修改时间',
  'list.dir': '文件夹',
  'list.upload': '上传',
  'list.loadError': '加载失败：{error}',
  'edit.back': '返回',
  'edit.preview': '预览',
  'edit.edit': '编辑',
  'edit.save': '保存',
  'edit.rename': '重命名',
  'edit.delete': '删除',
  'edit.deleteConfirm': '确定删除「{name}」吗？此操作不可恢复。',
  'edit.saved': '已保存',
  'edit.error': '操作失败：{error}',
  'size.bytes': '{value} B',
  'size.kib': '{value} KB',
  'size.mib': '{value} MB',
  'time.now': '刚刚',
  'file.open': '打开',
  'file.download': '下载',
  'preview.back': '返回',
  'preview.binaryHint': '此格式不支持内嵌预览，可下载后用本机应用打开；我也可以用 docx_read / pdf_read / xlsx_read 读取内容。',
  'preview.extracted': '已提取 Word 正文预览（复杂排版请下载后用 Word 查看）',
  'preview.loading': '正在提取 Word 正文…',
} as const

export const en: Record<keyof typeof zh, string> = {
  'entry.label': 'Knowledge',
  'entry.tooltip': 'Personal knowledge base: notes and study material we maintain together',
  'panel.title': '📚 Knowledge Base',
  'list.empty': 'The knowledge base is empty. Click "New" to create the first note.',
  'list.new': 'New',
  'list.newPlaceholder': 'File name (e.g. study-notes.md)',
  'list.refresh': 'Refresh',
  'list.up': 'Up',
  'list.name': 'Name',
  'list.size': 'Size',
  'list.modified': 'Modified',
  'list.dir': 'Folder',
  'list.upload': 'Upload',
  'list.loadError': 'Failed to load: {error}',
  'edit.back': 'Back',
  'edit.preview': 'Preview',
  'edit.edit': 'Edit',
  'edit.save': 'Save',
  'edit.rename': 'Rename',
  'edit.delete': 'Delete',
  'edit.deleteConfirm': 'Delete "{name}"? This cannot be undone.',
  'edit.saved': 'Saved',
  'edit.error': 'Operation failed: {error}',
  'size.bytes': '{value} B',
  'size.kib': '{value} KB',
  'size.mib': '{value} MB',
  'time.now': 'just now',
  'file.open': 'Open',
  'file.download': 'Download',
  'preview.back': 'Back',
  'preview.binaryHint': 'This format cannot be previewed inline. Download and open it with a local app — or ask me to read it with docx_read / pdf_read / xlsx_read.',
  'preview.extracted': 'Extracted Word body preview (open in Word for full fidelity)',
  'preview.loading': 'Extracting Word body…',
}

export type KbKey = keyof typeof zh

/** Interpolate {name} placeholders in a dictionary value. */
export function t(dict: Record<string, string>, key: KbKey, values?: Record<string, string | number>): string {
  let out = dict[key] ?? key
  if (values !== undefined) {
    for (const [name, value] of Object.entries(values)) out = out.replace(`{${name}}`, String(value))
  }
  return out
}
