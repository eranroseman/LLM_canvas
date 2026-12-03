import { resolveTarget } from './selection.js'

export function locateAnchor(state, anchor) {
  const source = Array.from(state.sources.values()).find(({ doc }) =>
    doc.items.has(anchor?.itemId) || doc.blocks.has(anchor?.blockId))
  if (!source || (source.turn && !locateAnchor(state, source.turn.anchor))) return null
  const target = resolveTarget(anchor, source.doc, state.dismissedIds)
  return target && { ...source, target }
}

export function buildSelectionRequest(state, anchor, action, question, includeGroup = false) {
  const source = locateAnchor(state, anchor)
  if (!source || (source.turn && !locateAnchor(state, source.turn.anchor))) return null
  const { target, root, exchange, turn } = source
  const payload = { kind: 'selection', originQuestion: root.question, action, target }
  if (action === 'Ask a question') {
    if (!question?.trim()) return null
    payload.question = question
  }
  const origin = exchange ? locateAnchor(state, exchange.origin) : source
  if (!origin) return null
  if (turn) payload.parent = { origin: origin.target, question: turn.question ?? turn.action }
  if (includeGroup || /\b(?:remaining|other)\s+(?:papers?|rows?|items?|entries)|\bcompare\s+(?:these|the|those)\s+(?:items?|rows?|papers?)/i.test(question ?? '')) {
    const itemId = origin.target.itemId ?? origin.target.owner?.itemId
    const groupId = origin.doc.blocks.get(origin.target.blockId)?.groupId ?? origin.doc.items.get(itemId)?.groupId
    payload.active = activeEvidence(origin.doc, state.dismissedIds, groupId)
  }
  return payload
}

export function activeEvidence(doc, dismissedIds, groupId) {
  return doc.evidence.filter(entry => {
    const owner = doc.items.get(entry.itemId) ?? doc.blocks.get(entry.blockId)
    return !groupId || owner.groupId === groupId
  }).map(entry => doc.eligible(entry, dismissedIds)).filter(Boolean)
}

export async function postChat(payload) {
  const response = await fetch('http://localhost:5001/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error('The chat request failed (' + response.status + ').')
  const { message } = await response.json()
  if (typeof message !== 'string' || !message.trim()) throw new Error('The response was empty.')
  return message
}
