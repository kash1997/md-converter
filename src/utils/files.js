const INVALID_FILENAME = /[<>:"/\\|?*\u0000-\u001f]/g

export function sanitizeFilename(name) {
  return (name || '')
    .replace(INVALID_FILENAME, '')
    .replace(/[.\s]+$/g, '')
    .trim()
}

export function baseNameFromFile(name) {
  const base = String(name || '').replace(/\.(md|markdown|txt)$/i, '')
  return sanitizeFilename(base.trim())
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Give the browser a moment to start the download before releasing the URL.
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
