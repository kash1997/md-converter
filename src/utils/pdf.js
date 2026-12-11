import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'

const PAGE_MARGIN_MM = 20
// The offscreen export sheet is rendered at this width (A4 210 mm minus 2x20 mm).
const EXPORT_CONTENT_WIDTH_MM = 170

function collectBreakOffsets(element) {
  const base = element.getBoundingClientRect().top
  const nodes = element.querySelectorAll(
    'h1,h2,h3,h4,h5,h6,p,li,pre,blockquote,tr,hr,table',
  )
  const offsets = new Set()

  nodes.forEach((node) => {
    const rect = node.getBoundingClientRect()
    if (rect.height > 0) offsets.add(Math.round(rect.bottom - base))
  })

  return [...offsets].sort((a, b) => a - b)
}

export async function exportPdf(element, filename) {
  if (!element) throw new Error('Nothing to export yet.')

  const cssHeight = Math.max(element.scrollHeight, element.offsetHeight, 1)
  const scale = cssHeight > 6000 ? 1.5 : 2

  let canvas
  try {
    canvas = await html2canvas(element, {
      scale,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    })
  } catch (error) {
    console.error('PDF capture failed:', error)
    throw new Error('Could not render the PDF. Please try again.')
  }

  if (!canvas.width || !canvas.height) {
    throw new Error('Could not render the PDF. Please try again.')
  }

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const contentWidth = pageWidth - PAGE_MARGIN_MM * 2
  const contentHeight = pageHeight - PAGE_MARGIN_MM * 2

  // Map the export sheet's pixels onto the printable content width.
  const pxPerMm = canvas.width / contentWidth
  const pageSlicePx = Math.floor(contentHeight * pxPerMm)
  const minSlicePx = Math.floor(pageSlicePx * 0.35)
  const scaleY = canvas.height / cssHeight

  const breakOffsets = collectBreakOffsets(element)
    .map((offset) => Math.round(offset * scaleY))
    .filter((offset) => offset > 0)

  let offsetY = 0
  let pageIndex = 0

  while (offsetY < canvas.height) {
    let endY = Math.min(offsetY + pageSlicePx, canvas.height)

    // Prefer a block boundary so page breaks do not slice through blocks.
    if (endY < canvas.height) {
      let candidate = null
      for (const offset of breakOffsets) {
        if (offset > offsetY + minSlicePx && offset <= endY) candidate = offset
        else if (offset > endY) break
      }
      if (candidate) endY = candidate
    }

    const sliceHeight = Math.max(1, endY - offsetY)
    const slice = document.createElement('canvas')
    slice.width = canvas.width
    slice.height = sliceHeight

    const ctx = slice.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, slice.width, slice.height)
    ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight)

    if (pageIndex > 0) pdf.addPage()
    pdf.addImage(
      slice.toDataURL('image/jpeg', 0.94),
      'JPEG',
      PAGE_MARGIN_MM,
      PAGE_MARGIN_MM,
      contentWidth,
      sliceHeight / pxPerMm,
    )

    offsetY = endY
    pageIndex += 1
    if (pageIndex > 200) break
  }

  pdf.save(filename)
}
