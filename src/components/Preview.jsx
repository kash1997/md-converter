import { useCallback, useEffect, useRef, useState } from 'react'
import { renderAsync } from 'docx-preview'
import { markdownToDocxBlob } from '../utils/docx.js'
import { themes } from '../data/themes.js'

const TABS = [
  { id: 'word', label: 'Word' },
  { id: 'pdf', label: 'PDF' },
]

function sameFit(a, b) {
  return (
    Math.abs(a.scale - b.scale) < 0.001 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  )
}

function EmptyState() {
  return (
    <div className="empty-state">
      <p className="empty-title">Nothing to preview</p>
      <p className="empty-sub">Start typing Markdown in the editor.</p>
    </div>
  )
}

function WordPreview({ markdown, html, theme, docThemeStyle }) {
  const viewportRef = useRef(null)
  const hostRef = useRef(null)
  const runIdRef = useRef(0)
  const [phase, setPhase] = useState('loading')
  const [note, setNote] = useState('')
  const [fit, setFit] = useState({ scale: 1, width: 0, height: 0 })

  const measure = useCallback(() => {
    const host = hostRef.current
    const viewport = viewportRef.current
    if (!host || !viewport) return

    const wrapper = host.querySelector('.docx-wrapper')
    const target = wrapper || host
    const contentWidth = target.scrollWidth || target.offsetWidth
    const contentHeight = target.scrollHeight || target.offsetHeight
    const available = viewport.clientWidth - 24
    if (!contentWidth || available <= 0) return

    const scale = Math.min(1, available / contentWidth)
    const next = { scale, width: contentWidth * scale, height: contentHeight * scale }
    setFit((prev) => (sameFit(prev, next) ? prev : next))
  }, [])

  useEffect(() => {
    const runId = ++runIdRef.current
    let cancelled = false
    const host = hostRef.current
    if (host) host.innerHTML = ''
    setFit({ scale: 1, width: 0, height: 0 })

    if (!markdown.trim()) {
      setPhase('empty')
      return () => {
        cancelled = true
      }
    }

    setPhase('loading')
    setNote('')

    ;(async () => {
      try {
        const blob = await markdownToDocxBlob(markdown, theme)
        if (cancelled || runId !== runIdRef.current) return

        const target = hostRef.current
        if (!target) return
        target.innerHTML = ''

        await renderAsync(blob, target, null, {
          className: 'docx',
          inWrapper: true,
          breakPages: true,
          useBase64URL: true,
          ignoreWidth: false,
          ignoreHeight: false,
        })

        if (cancelled || runId !== runIdRef.current) return

        await new Promise((resolve) => requestAnimationFrame(() => resolve()))
        if (cancelled || runId !== runIdRef.current) return

        measure()
        setPhase('ready')
      } catch (error) {
        console.error('Word preview failed:', error)
        if (cancelled || runId !== runIdRef.current) return
        setPhase('fallback')
        setNote(
          'Live Word rendering was unavailable, so this is a styled preview. The .docx download still works.',
        )
      }
    })()

    return () => {
      cancelled = true
    }
  }, [markdown, theme, measure])

  useEffect(() => {
    if (phase !== 'ready') return
    const viewport = viewportRef.current
    if (!viewport) return

    const observer = new ResizeObserver(() => measure())
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [phase, measure])

  if (!markdown.trim()) return <EmptyState />

  return (
    <div className="word-viewport" ref={viewportRef}>
      {note ? <p className="inline-note">{note}</p> : null}
      {phase === 'loading' ? <p className="preview-loading">Rendering Word preview...</p> : null}

      <div
        className="word-fit"
        style={phase === 'ready' ? { width: fit.width, height: fit.height } : undefined}
      >
        <div
          ref={hostRef}
          className="docx-host"
          style={{
            transform: `scale(${fit.scale})`,
            transformOrigin: 'top left',
            visibility: phase === 'ready' ? 'visible' : 'hidden',
            display: phase === 'fallback' ? 'none' : undefined,
          }}
          aria-hidden={phase !== 'ready'}
        />
      </div>

      {phase === 'fallback' ? (
        <div className="paper word-paper" style={docThemeStyle}>
          <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      ) : null}
    </div>
  )
}

function PdfPreview({ html, docThemeStyle }) {
  const viewportRef = useRef(null)
  const paperRef = useRef(null)
  const [fit, setFit] = useState({ scale: 1, width: 0, height: 0 })

  const measure = useCallback(() => {
    const viewport = viewportRef.current
    const paper = paperRef.current
    if (!viewport || !paper) return

    const available = viewport.clientWidth - 32
    const paperWidth = paper.offsetWidth
    const paperHeight = paper.offsetHeight
    if (!paperWidth || available <= 0) return

    const scale = Math.min(1, available / paperWidth)
    const next = { scale, width: paperWidth * scale, height: paperHeight * scale }
    setFit((prev) => (sameFit(prev, next) ? prev : next))
  }, [])

  useEffect(() => {
    const viewport = viewportRef.current
    const paper = paperRef.current
    if (!viewport || !paper) return

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    observer.observe(paper)
    return () => observer.disconnect()
  }, [html, measure])

  if (!html) return <EmptyState />

  return (
    <div className="pdf-viewport" ref={viewportRef}>
      <div
        className="pdf-fit"
        style={fit.width ? { width: fit.width, height: fit.height } : undefined}
      >
        <div
          ref={paperRef}
          className="paper pdf-paper"
          style={{ ...docThemeStyle, transform: `scale(${fit.scale})`, transformOrigin: 'top left' }}
        >
          <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </div>
    </div>
  )
}

function ThemePicker({ themeId, onThemeChange }) {
  return (
    <div className="theme-picker" aria-label="Document theme">
      <span className="theme-picker-label">Theme</span>
      <div className="theme-swatches">
        {themes.map((theme) => (
          <button
            key={theme.id}
            type="button"
            className={`theme-swatch${theme.id === themeId ? ' is-active' : ''}`}
            onClick={() => onThemeChange(theme.id)}
            aria-label={`${theme.name} theme`}
            aria-pressed={theme.id === themeId}
            title={`${theme.name} (page / style / font)`}
          >
            <span className="theme-swatch-seg" style={{ background: theme.page }} />
            <span className="theme-swatch-seg" style={{ background: theme.style }} />
            <span className="theme-swatch-seg" style={{ background: theme.font }} />
          </button>
        ))}
      </div>
    </div>
  )
}

export default function Preview({ html, markdown, tab, onTabChange, theme, themeId, onThemeChange, docThemeStyle }) {
  return (
    <section className="panel preview-panel" aria-label="Document preview">
      <div className="tabs preview-tabs-row" role="tablist" aria-label="Preview format">
        <div className="tabs-group">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls={`panel-${item.id}`}
              className={`tab${tab === item.id ? ' is-active' : ''}`}
              onClick={() => onTabChange(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <ThemePicker themeId={themeId} onThemeChange={onThemeChange} />
      </div>

      <div
        className="preview-body"
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
      >
        {tab === 'word' ? (
          <WordPreview markdown={markdown} html={html} theme={theme} docThemeStyle={docThemeStyle} />
        ) : (
          <PdfPreview html={html} docThemeStyle={docThemeStyle} />
        )}
      </div>
    </section>
  )
}
