import { resolveTarget } from './selection.js'

export function locateAnchor(state, anchor) {
  const source = Array.from(state.sources.values()).find(({ doc }) =>
    doc.items.has(anchor?.itemId) || doc.blocks.has(anchor?.blockId))
  if (!source || (source.turn && !locateAnchor(state, source.turn.anchor))) return null
  const target = resolveTarget(anchor, source.doc, state.dismissedIds)
  return target && { ...source, target }
}

export function selectionScope(state, anchor) {
  const source = locateAnchor(state, anchor)
  const origin = source?.exchange ? locateAnchor(state, source.exchange.origin) : source
  if (!origin) return null
  const itemId = origin.target.itemId ?? origin.target.owner?.itemId
  const groupId = origin.doc.blocks.get(origin.target.blockId)?.groupId ?? origin.doc.items.get(itemId)?.groupId
  if (!groupId) return null
  const active = activeEvidence(origin.doc, state.dismissedIds, groupId)
  // Group identity survives dismissal of its last eligible item.
  const nodes = [...origin.doc.nodes]
  let kind
  while (nodes.length) {
    const node = nodes.pop()
    if (typeof node === 'string') continue
    if (node.groupId === groupId) { kind = node.tag === 'table' ? 'row' : 'item'; break }
    nodes.push(...node.children)
  }
  return kind ? { groupId, kind, active, count: active.length, fromExchange: Boolean(source.turn) } : null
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
    payload.active = selectionScope(state, anchor)?.active ?? activeEvidence(origin.doc, state.dismissedIds)
  }
  return payload
}

export function activeEvidence(doc, dismissedIds, groupId) {
  return doc.evidence.filter(entry => {
    const owner = doc.items.get(entry.itemId) ?? doc.blocks.get(entry.blockId)
    return !groupId || owner.groupId === groupId
  }).map(entry => doc.eligible(entry, dismissedIds)).filter(Boolean)
}

export async function postChat(payload, signal) {
  const controller = new AbortController()
  const stop = () => controller.abort()
  let timedOut = false
  const cancelled = new Promise((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(new Error(timedOut
      ? 'The answer service took too long. Your question is kept; try again.'
      : 'Request stopped. Your question is kept; you can try again.')), { once: true })
  })
  signal?.addEventListener('abort', stop, { once: true })
  const timer = setTimeout(() => { timedOut = true; stop() }, 60_000)
  if (signal?.aborted) stop()
  async function request() {
    let response
    try {
      response = await fetch('http://localhost:5001/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: controller.signal,
      })
    } catch {
      throw new Error('Could not connect to the answer service. Your question is kept; try again.')
    }
    if (!response.ok) throw new Error('The answer service is unavailable. Your question is kept; try again.')
    let data
    try { data = await response.json() } catch {
      throw new Error('The service sent an unreadable answer. Your question is kept; try again.')
    }
    if (typeof data?.message !== 'string' || !data.message.trim())
      throw new Error('The service sent an empty answer. Your question is kept; try again.')
    return data.message
  }
  try {
    if (controller.signal.aborted) return await cancelled
    return await Promise.race([cancelled, request()])
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}
