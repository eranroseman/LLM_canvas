import { marked } from 'marked'
import DOMPurify from 'dompurify'

const tags = 'a b blockquote br code del div em h1 h2 h3 h4 h5 h6 hr i img kbd li mark ol p pre s samp section small span strong sub sup table tbody td th thead tr ul'.split(' ')
const containers = new Set('blockquote div li section'.split(' '))
const structural = new Set('blockquote div h1 h2 h3 h4 h5 h6 hr ol p pre section table ul'.split(' '))
const textTags = new Set('h1 h2 h3 h4 h5 h6 p pre th td'.split(' '))

export function parseDocument(sourceId, markdown) {
  const fragment = DOMPurify.sanitize(marked.parse(markdown), {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: tags,
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'start', 'colspan', 'rowspan'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
  const blocks = new Map()
  const items = new Map()
  const evidence = []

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
      if (wrapRuns && !structural.has(child.localName)) {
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
        const headers = element.closest('table').tHead?.rows[0]?.cells ?? []
        entry = { kind: 'row', itemId, cells: Array.from(element.cells, (cell, i) => ({
          label: headers[i]?.textContent ?? '', value: cell.textContent,
        })) }
      }
      items.set(itemId, { ...entry, groupId: context.groupId, parentId: context.itemId })
      evidence.push(entry)
      context = { ...context, itemId }
    }
    if (textTags.has(tag)) addBlock(node, path, element.textContent, context)
    if (tag === 'th') attrs.scope = 'col'
    node.children = children(element, path, context, containers.has(tag))
    return node
  }

  return { sourceId, nodes: children(fragment, 'root', {}, true), blocks, items, evidence }
}
