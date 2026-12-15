import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import { marked } from 'marked'
import { docxColor, resolveDocTheme } from './theme.js'

const BODY_FONT = 'Calibri'
const CODE_FONT = 'Consolas'

function makeDocColors(theme) {
  const t = resolveDocTheme(theme || {})
  return {
    body: docxColor(t.font),
    heading: docxColor(t.heading),
    muted: docxColor(t.muted),
    line: docxColor(t.style),
    codeShade: docxColor(t.codeBg),
    codeText: docxColor(t.codeText),
    link: docxColor(t.link),
    subtle: docxColor(t.subtle),
  }
}

let COLORS = makeDocColors()

const HEADING_LEVELS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
]

function headingLevel(depth) {
  return HEADING_LEVELS[Math.min(Math.max(depth, 1), 6) - 1]
}

function stripTags(value) {
  return String(value || '').replace(/<[^>]+>/g, '')
}

function inlineRuns(tokens = [], inherited = {}) {
  const runs = []

  for (const token of tokens) {
    switch (token.type) {
      case 'text':
        if (Array.isArray(token.tokens) && token.tokens.length) {
          runs.push(...inlineRuns(token.tokens, inherited))
        } else if (token.text) {
          runs.push(new TextRun({ text: token.text, ...inherited }))
        }
        break

      case 'escape':
        runs.push(new TextRun({ text: token.text || '', ...inherited }))
        break

      case 'strong':
        runs.push(...inlineRuns(token.tokens, { ...inherited, bold: true }))
        break

      case 'em':
        runs.push(...inlineRuns(token.tokens, { ...inherited, italics: true }))
        break

      case 'del':
        runs.push(...inlineRuns(token.tokens, { ...inherited, strike: true }))
        break

      case 'codespan':
        runs.push(
          new TextRun({
            text: token.text || '',
            font: CODE_FONT,
            size: 20,
            shading: { type: ShadingType.CLEAR, fill: COLORS.codeShade, color: 'auto' },
            ...inherited,
          }),
        )
        break

      case 'br':
        runs.push(new TextRun({ text: '', break: 1, ...inherited }))
        break

      case 'link': {
        const linkTokens =
          token.tokens && token.tokens.length
            ? token.tokens
            : [{ type: 'text', text: token.text || token.href || '' }]
        runs.push(
          new ExternalHyperlink({
            link: token.href || '',
            children: inlineRuns(linkTokens, {
              ...inherited,
              color: COLORS.link,
              underline: {},
            }),
          }),
        )
        break
      }

      case 'image':
        runs.push(
          new TextRun({
            text: token.text || token.title || 'image',
            italics: true,
            ...inherited,
          }),
        )
        break

      case 'html':
        runs.push(new TextRun({ text: stripTags(token.text), ...inherited }))
        break

      default:
        if (Array.isArray(token.tokens) && token.tokens.length) {
          runs.push(...inlineRuns(token.tokens, inherited))
        } else if (token.text) {
          runs.push(new TextRun({ text: token.text, ...inherited }))
        }
    }
  }

  return runs
}

function renderListItems(items, ordered, level) {
  const out = []

  for (const item of items || []) {
    const inline = []
    const nested = []

    for (const child of item.tokens || []) {
      if (child.type === 'list') {
        nested.push(child)
      } else if (child.type === 'paragraph' || child.type === 'text') {
        if (child.tokens && child.tokens.length) inline.push(...child.tokens)
        else if (child.text) inline.push({ type: 'text', text: child.text })
      } else {
        inline.push(child)
      }
    }

    const children = inlineRuns(inline)
    if (item.task) {
      children.unshift(new TextRun({ text: item.checked ? '\u2611 ' : '\u2610 ' }))
    }

    out.push(
      new Paragraph({
        ...(ordered
          ? { numbering: { reference: 'md-ordered', level: Math.min(level, 2) } }
          : { bullet: { level: Math.min(level, 2) } }),
        children: children.length ? children : [new TextRun('')],
        spacing: { after: level === 0 ? 80 : 0 },
      }),
    )

    for (const nestedList of nested) {
      out.push(...renderListItems(nestedList.items, Boolean(nestedList.ordered), level + 1))
    }
  }

  return out
}

function codeParagraphs(text) {
  const lines = String(text || '').replace(/\n$/, '').split('\n')
  const runs = lines.map((line, index) => {
    const options = {
      text: line.length ? line : ' ',
      font: CODE_FONT,
      size: 20,
      color: COLORS.codeText,
    }
    if (index > 0) options.break = 1
    return new TextRun(options)
  })

  return [
    new Paragraph({
      children: runs.length ? runs : [new TextRun(' ')],
      shading: { type: ShadingType.CLEAR, fill: COLORS.codeShade, color: 'auto' },
      spacing: { before: 120, after: 180 },
      indent: { left: 240, right: 240 },
      border: {
        left: { style: BorderStyle.SINGLE, size: 12, color: COLORS.line, space: 8 },
      },
    }),
  ]
}

function blockquoteParagraphs(token) {
  const out = []

  for (const child of token.tokens || []) {
    if (child.type === 'paragraph') {
      out.push(
        new Paragraph({
          children: inlineRuns(child.tokens, { italics: true, color: COLORS.muted }),
          indent: { left: 360 },
          border: {
            left: { style: BorderStyle.SINGLE, size: 12, color: COLORS.line, space: 10 },
          },
          spacing: { after: 120 },
        }),
      )
    } else if (child.type === 'heading') {
      out.push(
        new Paragraph({
          heading: headingLevel(child.depth),
          children: inlineRuns(child.tokens),
          indent: { left: 360 },
        }),
      )
    } else {
      out.push(...blockChildren([child]))
    }
  }

  return out
}

function tableCell(cellToken, isHeader) {
  const tokens =
    cellToken.tokens && cellToken.tokens.length
      ? cellToken.tokens
      : [{ type: 'text', text: cellToken.text || '' }]

  return new TableCell({
    children: [
      new Paragraph({
        children: inlineRuns(tokens, isHeader ? { bold: true, color: COLORS.heading } : {}),
        spacing: { before: 40, after: 40 },
      }),
    ],
    shading: isHeader
      ? { type: ShadingType.CLEAR, fill: COLORS.subtle, color: 'auto' }
      : undefined,
    margins: { top: 60, bottom: 60, left: 110, right: 110 },
  })
}

function tableNode(token) {
  const border = { style: BorderStyle.SINGLE, size: 4, color: COLORS.line }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: border,
      bottom: border,
      left: border,
      right: border,
      insideHorizontal: border,
      insideVertical: border,
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: (token.header || []).map((cellToken) => tableCell(cellToken, true)),
      }),
      ...(token.rows || []).map(
        (row) =>
          new TableRow({
            children: row.map((cellToken) => tableCell(cellToken, false)),
          }),
      ),
    ],
  })
}

function blockChildren(tokens = []) {
  const children = []

  for (const token of tokens) {
    switch (token.type) {
      case 'heading':
        children.push(
          new Paragraph({
            heading: headingLevel(token.depth),
            children: inlineRuns(token.tokens),
            spacing: { before: 200, after: 100 },
          }),
        )
        break

      case 'paragraph':
        children.push(
          new Paragraph({
            children: inlineRuns(token.tokens),
            spacing: { after: 140 },
            alignment: AlignmentType.LEFT,
          }),
        )
        break

      case 'list':
        children.push(...renderListItems(token.items, Boolean(token.ordered), 0))
        break

      case 'code':
        children.push(...codeParagraphs(token.text))
        break

      case 'blockquote':
        children.push(...blockquoteParagraphs(token))
        break

      case 'table':
        children.push(tableNode(token))
        break

      case 'hr':
        children.push(
          new Paragraph({
            children: [new TextRun('')],
            spacing: { before: 120, after: 220 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: COLORS.line } },
          }),
        )
        break

      case 'html': {
        const text = stripTags(token.text).trim()
        if (text) {
          children.push(new Paragraph({ children: [new TextRun({ text })] }))
        }
        break
      }

      case 'space':
      case 'def':
        break

      default:
        if (Array.isArray(token.tokens) && token.tokens.length) {
          children.push(new Paragraph({ children: inlineRuns(token.tokens) }))
        } else if (token.text) {
          children.push(new Paragraph({ children: [new TextRun({ text: stripTags(token.text) })] }))
        }
    }
  }

  return children
}

function buildDocument(children) {
  return new Document({
    styles: {
      default: {
        document: {
          run: { font: BODY_FONT, size: 22, color: COLORS.body },
          paragraph: { spacing: { line: 276 } },
        },
        heading1: {
          run: { font: BODY_FONT, size: 40, bold: true, color: COLORS.heading },
          paragraph: { spacing: { before: 240, after: 120 } },
        },
        heading2: {
          run: { font: BODY_FONT, size: 32, bold: true, color: COLORS.heading },
          paragraph: { spacing: { before: 240, after: 100 } },
        },
        heading3: {
          run: { font: BODY_FONT, size: 26, bold: true, color: COLORS.heading },
          paragraph: { spacing: { before: 200, after: 80 } },
        },
        heading4: {
          run: { font: BODY_FONT, size: 24, bold: true, color: COLORS.heading },
          paragraph: { spacing: { before: 160, after: 60 } },
        },
        heading5: {
          run: { font: BODY_FONT, size: 22, bold: true, color: COLORS.heading },
          paragraph: { spacing: { before: 140, after: 60 } },
        },
        heading6: {
          run: { font: BODY_FONT, size: 22, bold: true, color: COLORS.heading },
          paragraph: { spacing: { before: 120, after: 60 } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: 'md-ordered',
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: '%1.',
              alignment: AlignmentType.START,
              style: { paragraph: { indent: { left: 720, hanging: 360 } } },
            },
            {
              level: 1,
              format: LevelFormat.LOWER_LETTER,
              text: '%2.',
              alignment: AlignmentType.START,
              style: { paragraph: { indent: { left: 1440, hanging: 360 } } },
            },
            {
              level: 2,
              format: LevelFormat.LOWER_ROMAN,
              text: '%3.',
              alignment: AlignmentType.START,
              style: { paragraph: { indent: { left: 2160, hanging: 360 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            // A4 portrait in twips, with 20 mm margins.
            size: { width: 11906, height: 16838 },
            margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
          },
        },
        children: children.length ? children : [new Paragraph('')],
      },
    ],
  })
}

export async function markdownToDocxBlob(markdown, theme) {
  COLORS = makeDocColors(theme)
  const tokens = marked.lexer(markdown || '')
  const children = blockChildren(tokens)
  const doc = buildDocument(children)
  return Packer.toBlob(doc)
}
