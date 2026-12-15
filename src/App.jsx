import { useEffect, useMemo, useRef, useState } from 'react'
import Editor from './components/Editor.jsx'
import Preview from './components/Preview.jsx'
import DownloadModal from './components/DownloadModal.jsx'
import { sampleMarkdown } from './data/sample.js'
import { defaultTheme, getThemeById } from './data/themes.js'
import { renderMarkdown, isEmptyMarkdown } from './utils/markdown.js'
import { markdownToDocxBlob } from './utils/docx.js'
import { exportPdf } from './utils/pdf.js'
import { baseNameFromFile, sanitizeFilename, triggerDownload } from './utils/files.js'
import { themeToCssVars } from './utils/theme.js'

export default function App() {
  const [markdown, setMarkdown] = useState(sampleMarkdown)
  const [debounced, setDebounced] = useState(sampleMarkdown)
  const [tab, setTab] = useState('word')
  const [panel, setPanel] = useState('editor')
  const [modalOpen, setModalOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [notice, setNotice] = useState('')
  const [fileName, setFileName] = useState('document')
  const [themeId, setThemeId] = useState(() => {
    try {
      return localStorage.getItem('mdc-theme') || defaultTheme.id
    } catch {
      return defaultTheme.id
    }
  })
  const exportSheetRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(markdown), 300)
    return () => clearTimeout(timer)
  }, [markdown])

  useEffect(() => {
    try {
      localStorage.setItem('mdc-theme', themeId)
    } catch {
      // ignore storage failures
    }
  }, [themeId])

  const activeTheme = useMemo(() => getThemeById(themeId), [themeId])
  const docThemeStyle = useMemo(() => themeToCssVars(activeTheme), [activeTheme])
  const html = useMemo(() => renderMarkdown(debounced), [debounced])
  const format = tab === 'word' ? 'docx' : 'pdf'

  const handleChange = (value) => {
    setMarkdown(value)
    if (notice) setNotice('')
  }

  const handleImportClick = () => {
    if (fileInputRef.current) {
      // Clear before opening so picking the same file fires onChange again.
      fileInputRef.current.value = ''
      fileInputRef.current.click()
    }
  }

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0]
    // Reset immediately so the same file can be imported again later.
    event.target.value = ''
    if (!file) return

    try {
      const text = await file.text()
      setMarkdown(text)
      setDebounced(text)

      const nextName = baseNameFromFile(file.name)
      if (nextName) setFileName(nextName)

      if (isEmptyMarkdown(text)) {
        setNotice('The selected file is empty.')
      } else {
        setNotice('')
      }
    } catch (error) {
      console.error('Failed to read file:', error)
      setNotice('Could not read that file.')
    }
  }

  const openModal = () => {
    if (isEmptyMarkdown(markdown)) {
      setNotice('Add some Markdown before downloading.')
      return
    }
    // Flush the debounce so the export uses exactly what is in the editor.
    setDebounced(markdown)
    setNotice('')
    setModalOpen(true)
  }

  const handleDownload = async (rawName) => {
    const name = sanitizeFilename(rawName)
    if (!name) throw new Error('Enter a file name.')

    if (isEmptyMarkdown(markdown)) {
      throw new Error('Add some Markdown before downloading.')
    }

    setExporting(true)
    try {
      if (tab === 'word') {
        const blob = await markdownToDocxBlob(debounced, activeTheme)
        triggerDownload(blob, `${name}.docx`)
      } else {
        await exportPdf(exportSheetRef.current, `${name}.pdf`)
      }
      setFileName(name)
      setModalOpen(false)
    } catch (error) {
      console.error('Download failed:', error)
      throw error instanceof Error ? error : new Error('Export failed. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            MD
          </span>
          <h1 className="brand-title">MD Converter</h1>
        </div>
        <div className="topbar-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,text/markdown,text/plain"
            className="sr-only"
            aria-label="Import a Markdown file"
            onChange={handleFileChange}
          />
          <button type="button" className="btn btn-secondary action-btn" onClick={handleImportClick}>
            Import .md
          </button>
          <button type="button" className="btn btn-primary action-btn" onClick={openModal}>
            Download
          </button>
        </div>
      </header>

      <div className="mobile-switch" role="tablist" aria-label="Panel">
        <button
          type="button"
          role="tab"
          aria-selected={panel === 'editor'}
          className={panel === 'editor' ? 'is-active' : ''}
          onClick={() => setPanel('editor')}
        >
          Editor
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={panel === 'preview'}
          className={panel === 'preview' ? 'is-active' : ''}
          onClick={() => setPanel('preview')}
        >
          Preview
        </button>
      </div>

      {notice ? (
        <div className="inline-alert" role="alert">
          {notice}
        </div>
      ) : null}

      <main className={`workspace ${panel === 'editor' ? 'show-editor' : 'show-preview'}`}>
        <Editor value={markdown} onChange={handleChange} />
        <Preview
          html={html}
          markdown={debounced}
          tab={tab}
          onTabChange={setTab}
          theme={activeTheme}
          themeId={themeId}
          onThemeChange={setThemeId}
          docThemeStyle={docThemeStyle}
        />
      </main>

      {/* Always mounted at printable width so PDF export is independent of the scaled preview. */}
      <div className="pdf-export-sheet" aria-hidden="true" inert ref={exportSheetRef} style={docThemeStyle}>
        <div className="markdown-body export-body" dangerouslySetInnerHTML={{ __html: html }} />
      </div>

      <DownloadModal
        open={modalOpen}
        format={format}
        initialName={fileName}
        exporting={exporting}
        onClose={() => {
          if (!exporting) setModalOpen(false)
        }}
        onDownload={handleDownload}
      />
    </div>
  )
}
