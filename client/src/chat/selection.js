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
