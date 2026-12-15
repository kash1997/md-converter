function normalizeHex(hex) {
  const value = String(hex || '').trim().replace('#', '')
  if (value.length === 3) {
    return value
      .split('')
      .map((ch) => ch + ch)
      .join('')
      .toLowerCase()
  }
  if (value.length === 6) return value.toLowerCase()
  return '000000'
}

function hexToRgb(hex) {
  const clean = normalizeHex(hex)
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}

function rgbToHex({ r, g, b }) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

function mix(hexA, hexB, amount) {
  const a = hexToRgb(hexA)
  const b = hexToRgb(hexB)
  const t = Math.max(0, Math.min(1, amount))
  return rgbToHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  })
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex)
  const channel = (v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function isDarkColor(hex) {
  return luminance(hex) < 0.45
}

export function docxColor(hex) {
  return normalizeHex(hex).toUpperCase()
}

export function resolveDocTheme(theme) {
  const page = theme?.page || '#ffffff'
  const style = theme?.style || '#d1d5db'
  const font = theme?.font || '#1f2937'
  const dark = isDarkColor(page)

  return {
    page,
    style,
    font,
    heading: mix(font, page, dark ? 0.08 : 0.12),
    muted: mix(font, page, 0.42),
    subtle: mix(style, page, dark ? 0.72 : 0.82),
    codeBg: mix(style, page, dark ? 0.78 : 0.86),
    codeText: mix(font, page, 0.1),
    link: dark ? mix(style, '#8ab4ff', 0.35) : mix(font, '#1d4ed8', 0.35),
  }
}

export function themeToCssVars(theme) {
  const t = resolveDocTheme(theme)
  return {
    '--doc-page': t.page,
    '--doc-style': t.style,
    '--doc-font': t.font,
    '--doc-heading': t.heading,
    '--doc-muted': t.muted,
    '--doc-subtle': t.subtle,
    '--doc-code-bg': t.codeBg,
    '--doc-code-text': t.codeText,
    '--doc-link': t.link,
  }
}
