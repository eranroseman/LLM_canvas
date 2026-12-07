function blockAt(node) {
  return (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('[data-block-id]')
}

export function captureRange(range, doc) {
  if (!range || range.collapsed) return null
  const first = blockAt(range.startContainer)
  const last = blockAt(range.endContainer)
  const block = doc.blocks.get(first?.dataset.blockId)
  const other = doc.blocks.get(last?.dataset.blockId)
  if (!block || !other) return null
  if (first !== last) {
    const owner = block.itemId === other.itemId && doc.items.get(block.itemId)
    return owner ? { kind: owner.kind, itemId: owner.itemId } : null
  }
  const prefix = range.cloneRange()
  prefix.selectNodeContents(first)
  prefix.setEnd(range.startContainer, range.startOffset)
  const start = prefix.toString().length
  const quote = range.toString()
  const end = start + quote.length
  if (!quote.trim() || block.text.slice(start, end) !== quote) return null
  return { kind: 'phrase', blockId: block.blockId, start, end, quote }
}

export function resolveTarget(anchor, doc, dismissedIds) {
  if (!anchor || !doc) return null
  const block = doc.blocks.get(anchor.blockId)
  const itemId = anchor.itemId ?? block?.itemId
  for (let id = itemId; id; id = doc.items.get(id)?.parentId)
    if (dismissedIds.has(id)) return null
  const owner = itemId && doc.eligible(doc.evidence.find(entry => entry.itemId === itemId), dismissedIds)
  if (anchor.kind !== 'phrase') return owner?.kind === anchor.kind ? owner : null
  const { start, end, quote } = anchor
  if (!block || !Number.isInteger(start) || !Number.isInteger(end) ||
      start < 0 || end <= start || end > block.text.length || block.text.slice(start, end) !== quote) return null
  const segments = new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(block.text)
  const sentenceStart = segments.containing(start).index
  const last = segments.containing(end - 1)
  const sentence = block.text.slice(sentenceStart, last.index + last.segment.length).trimEnd()
  return { ...anchor, sentenceStart, sentence, ...(owner && { owner }) }
}

// Restore DOM endpoints for painting after keyboard selection or a layout change.
export function passageRange(element, anchor) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let offset = 0
  let started = false
  while (walker.nextNode()) {
    const node = walker.currentNode
    const limit = offset + node.length
    if (!started && anchor.start < limit) {
      range.setStart(node, anchor.start - offset)
      started = true
    }
    if (started && anchor.end <= limit) {
      range.setEnd(node, anchor.end - offset)
      return range
    }
    offset = limit
  }
  return null
}

// Even/odd crossings work for concave freehand outlines as well as simple circles.
function insideStroke(x, y, points) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j]
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x)
      inside = !inside
  }
  return inside
}

export function anchorFromStroke(points, sourceElement, doc) {
  if (points.length < 4) return null
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
  for (const {x,y} of points) {
    left = Math.min(left,x); right = Math.max(right,x)
    top = Math.min(top,y); bottom = Math.max(bottom,y)
  }
  const first = points[0], last = points.at(-1)
  if (Math.hypot(first.x-last.x, first.y-last.y) > Math.max(right-left,bottom-top) * .35) return null
  const blocks = []
  for (const element of sourceElement.querySelectorAll('[data-block-id]')) {
    const block = doc.blocks.get(element.dataset.blockId)
    if (!block) continue
    const bounds = element.getBoundingClientRect()
    const words = [...block.text.matchAll(/\S+/gu)]
    const hits = []
    if (bounds.right >= left && bounds.left <= right && bounds.bottom >= top && bounds.top <= bottom) {
      for (const [index, word] of words.entries()) {
        const range = passageRange(element, {start:word.index, end:word.index + word[0].length})
        if (Array.from(range?.getClientRects() ?? []).some(r => insideStroke(r.x+r.width/2,r.y+r.height/2,points)))
          hits.push(index)
      }
    }
    blocks.push({block,words,hits})
  }
  const selected = blocks.filter(entry => entry.hits.length)
  if (!selected.length) return null
  const {block,words,hits} = selected[0]
  const owner = doc.items.get(block.itemId)
  if (owner && selected.every(entry => entry.block.itemId === owner.itemId) &&
      blocks.filter(entry => entry.block.itemId === owner.itemId).every(entry => entry.words.length === entry.hits.length))
    return {kind:owner.kind,itemId:owner.itemId}
  if (selected.length !== 1 || hits.at(-1)-hits[0]+1 !== hits.length) return null
  const start = words[hits[0]].index
  const end = words[hits.at(-1)].index + words[hits.at(-1)][0].length
  return {kind:'phrase',blockId:block.blockId,start,end,quote:block.text.slice(start,end)}
}
