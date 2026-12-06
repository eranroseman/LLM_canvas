import DOMPurify from 'dompurify'
import { micromark } from 'micromark'
import { gfmAutolinkLiteral, gfmAutolinkLiteralHtml } from 'micromark-extension-gfm-autolink-literal'
import { gfmStrikethrough, gfmStrikethroughHtml } from 'micromark-extension-gfm-strikethrough'
import { gfmTable, gfmTableHtml } from 'micromark-extension-gfm-table'
import { gfmTaskListItem } from 'micromark-extension-gfm-task-list-item'

const markdownOptions = {
  // Pass HTML and URLs through to the DOMPurify allowlist below.
  allowDangerousHtml: true,
  allowDangerousProtocol: true,
  extensions: [gfmAutolinkLiteral(), gfmStrikethrough(), gfmTable(), gfmTaskListItem()],
  htmlExtensions: [gfmAutolinkLiteralHtml(), gfmStrikethroughHtml(), gfmTableHtml(), {
    exit: {
      taskListCheckValueChecked() { this.tag('☑') },
      taskListCheckValueUnchecked() { this.tag('☐') },
    },
  }],
}
const tags = 'a b blockquote br code del div em h1 h2 h3 h4 h5 h6 hr i img kbd li mark ol p pre s samp section small span strong sub sup table tbody td th thead tr ul'.split(' ')
const containers = new Set('blockquote div li section'.split(' '))
const structural = new Set('blockquote div h1 h2 h3 h4 h5 h6 hr li ol p pre section table tbody td th thead tr ul'.split(' '))
const structuralSelector = [...structural].join(',')
const textTags = new Set('h1 h2 h3 h4 h5 h6 p pre th td'.split(' '))

// Track logical columns within each row group. A rowspan of zero reaches its end.
function indexTable(table, rows) {
  const headers = []
  const geometry = { width: 0 }
  for (const section of [table.tHead, ...table.tBodies].filter(Boolean)) {
    let occupied = []
    Array.from(section.rows).forEach((row, rowIndex) => {
      occupied = occupied.filter(span => span.until > rowIndex)
      let column = 0
      const cells = []
      for (const cell of row.cells) {
        for (const span of occupied) {
          if (span.start <= column && column < span.end) column = span.end
        }
        const start = column
        const end = start + cell.colSpan
        if (section === table.tHead) {
          if (!['row', 'rowgroup'].includes(cell.scope)) headers.push({ start, end, cell })
        } else {
          const labels = headers.filter(header => header.start < end && start < header.end).map(header => header.cell)
          cells.push({ labels, cell })
        }
        // End open-ended spans at the last source row, before appended panel rows.
        const remaining = section.rows.length - rowIndex
        if (!cell.rowSpan || cell.rowSpan > remaining) cell.rowSpan = remaining
        if (cell.rowSpan !== 1) {
          occupied.push({ start, end, until: rowIndex + cell.rowSpan })
          occupied.sort((a, b) => a.start - b.start)
        }
        column = end
      }
      geometry.width = Math.max(geometry.width, column)
      const crossesBoundary = rowIndex + 1 < section.rows.length && occupied.some(span => span.until > rowIndex + 1)
      rows.set(row, { cells, geometry, crossesBoundary })
    })
  }
}

export function parseDocument(sourceId, markdown) {
  const fragment = DOMPurify.sanitize(micromark(markdown, markdownOptions), {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: tags,
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'start', 'colspan', 'rowspan', 'scope'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
  const tableRows = new WeakMap()
  fragment.querySelectorAll('table').forEach(table => indexTable(table, tableRows))
  const blocks = new Map()
  const items = new Map()
  const evidence = []
  const cellNodes = new WeakMap()
  const rowCells = new Map()

  function addBlock(node, path, text, context) {
    const blockId = sourceId + ':block:' + path
    node.blockId = blockId
    blocks.set(blockId, { blockId, text, ...context })
    if (!context.itemId && node.tag !== 'th') evidence.push({ kind: 'text', blockId, text })
  }

  function children(element, path, context, wrapRuns) {
    const result = []
    let run = []
    let start
    function flush() {
      if (!run.length) return
      const text = run.map(child => child.textContent).join('')
      const inline = run.map((child, i) => visit(child, path + '.' + (start + i), context))
      if (text.trim()) {
        const wrapper = { tag: 'span', children: inline }
        addBlock(wrapper, path + '.' + start, text, context)
        result.push(wrapper)
      } else result.push(...inline)
      run = []
    }
    Array.from(element.childNodes).forEach((child, i) => {
      if (wrapRuns && !structural.has(child.localName) && !child.querySelector?.(structuralSelector)) {
        if (!run.length) start = i
        run.push(child)
      } else {
        flush()
        result.push(visit(child, path + '.' + i, context))
      }
    })
    flush()
    return result
  }

  function visit(element, path, inherited) {
    if (element.nodeType !== Node.ELEMENT_NODE) return element.nodeType === Node.TEXT_NODE ? element.data : ''
    const tag = element.localName
    const attrs = Object.fromEntries(Array.from(element.attributes, attr => [attr.name, attr.value]))
    const node = { tag, attrs }
    let context = inherited
    if (['table', 'ul', 'ol'].includes(tag)) {
      node.groupId = sourceId + ':group:' + path
      context = { ...context, groupId: node.groupId }
    }
    if (tag === 'li' || (tag === 'tr' && element.parentElement.localName === 'tbody')) {
      const itemId = sourceId + ':item:' + path
      node.itemId = itemId
      let entry
      if (tag === 'li') {
        const copy = element.cloneNode(true)
        copy.querySelectorAll('ul,ol,table').forEach(child => child.remove())
        entry = { kind: 'item', itemId, text: copy.textContent.trim() }
      } else {
        const { cells, geometry, crossesBoundary } = tableRows.get(element)
        node.tableWidth = geometry.width
        node.crossesBoundary = crossesBoundary
        rowCells.set(itemId, cells)
        entry = { kind: 'row', itemId, cells: cells.map(({ labels, cell }) => ({
          label: labels.map(header => header.textContent).join(' / '), value: cell.textContent,
        })) }
      }
      items.set(itemId, { ...entry, groupId: context.groupId, parentId: context.itemId })
      evidence.push(entry)
      context = { ...context, itemId }
    }
    const cell = tag === 'td' || tag === 'th'
    if (cell) cellNodes.set(element, node)
    const compound = (textTags.has(tag) || !structural.has(tag)) && element.querySelector(structuralSelector)
    if (textTags.has(tag) && !compound) addBlock(node, path, element.textContent, context)
    if (tag === 'th' && !['row', 'col', 'rowgroup', 'colgroup'].includes(element.scope)) {
      delete attrs.scope
      if (element.closest('thead')) attrs.scope = 'col'
    }
    node.children = children(element, path, context, containers.has(tag) || compound)
    return node
  }

  function activeText(node, dismissedIds) {
    if (typeof node === 'string') return node
    if (dismissedIds.has(node.itemId)) return ''
    return node.children.map(child => activeText(child, dismissedIds)).join('')
  }

  function eligible(entry, dismissedIds) {
    for (let id = entry?.itemId; id; id = items.get(id)?.parentId) {
      if (dismissedIds.has(id)) return null
    }
    if (entry?.kind !== 'row') return entry
    return { kind: 'row', itemId: entry.itemId, cells: rowCells.get(entry.itemId).map(({ labels, cell }) => ({
      label: labels.map(header => activeText(cellNodes.get(header), dismissedIds)).join(' / '),
      value: activeText(cellNodes.get(cell), dismissedIds),
    })) }
  }

  return { sourceId, nodes: children(fragment, 'root', {}, true), blocks, items, evidence, eligible }
}
