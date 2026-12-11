import { marked } from 'marked'
import DOMPurify from 'dompurify'

marked.setOptions({
  gfm: true,
  breaks: true,
})

export function isEmptyMarkdown(markdown) {
  return !markdown || markdown.trim().length === 0
}

export function renderMarkdown(markdown) {
  if (isEmptyMarkdown(markdown)) return ''

  const raw = marked.parse(markdown)
  const clean = DOMPurify.sanitize(raw, {
    ADD_ATTR: ['target', 'rel'],
  })

  // Open links safely in a new tab without leaking the opener.
  const doc = new DOMParser().parseFromString(clean, 'text/html')
  doc.querySelectorAll('a[href]').forEach((link) => {
    link.setAttribute('target', '_blank')
    link.setAttribute('rel', 'noopener noreferrer')
  })

  return doc.body.innerHTML
}
