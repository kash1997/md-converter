import { useEffect, useRef, useState } from 'react'
import { sanitizeFilename } from '../utils/files.js'

export default function DownloadModal({
  open,
  format,
  initialName = 'document',
  exporting,
  onClose,
  onDownload,
}) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setName(initialName || 'document')
    setError('')

    const timer = setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 30)

    return () => clearTimeout(timer)
  }, [open, initialName])

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !exporting) {
        event.preventDefault()
        onClose()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, exporting, onClose])

  if (!open) return null

  const submit = async (event) => {
    event.preventDefault()
    if (exporting) return

    const clean = sanitizeFilename(name)
    if (!clean) {
      setError('Enter a file name.')
      inputRef.current?.focus()
      return
    }

    setError('')
    try {
      await onDownload(clean)
    } catch (err) {
      setError(err?.message || 'Export failed. Please try again.')
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !exporting) onClose()
      }}
    >
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-title"
        onSubmit={submit}
      >
        <h2 id="download-title" className="modal-title">
          Download document
        </h2>
        <p className="modal-format">Downloading as .{format}</p>

        <label className="modal-label" htmlFor="filename">
          File name
        </label>
        <div className="filename-row">
          <input
            id="filename"
            ref={inputRef}
            className="modal-input"
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (error) setError('')
            }}
            autoComplete="off"
            spellCheck="false"
            disabled={exporting}
          />
          <span className="filename-ext">.{format}</span>
        </div>

        {error ? (
          <p className="modal-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
            disabled={exporting}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={exporting}>
            {exporting ? 'Preparing...' : 'Download'}
          </button>
        </div>
      </form>
    </div>
  )
}
