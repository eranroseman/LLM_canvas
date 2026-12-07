const key = 'llm-canvas:conversation:v1'
const unavailable = 'Local saving is unavailable. This conversation will be lost on reload.'
const text = value => typeof value === 'string'
const anchor = value => value && (value.kind === 'phrase'
  ? text(value.blockId) && Number.isInteger(value.start) && Number.isInteger(value.end) && text(value.quote)
  : ['row', 'item'].includes(value.kind) && text(value.itemId))

export function loadSession() {
  let raw
  try { raw = localStorage.getItem(key) } catch { return { snapshot: null, notice: unavailable } }
  if (!raw) return { snapshot: null, notice: 'Conversation stays in this browser.' }
  try {
    const s = JSON.parse(raw)
    if (s?.version !== 1 || !Array.isArray(s.roots) || !Array.isArray(s.exchanges) ||
        !Array.isArray(s.dismissedIds) || !s.dismissedIds.every(text) || !text(s.draft) ||
        typeof s.pending !== 'boolean' || !text(s.error) ||
        !s.followUpDrafts || typeof s.followUpDrafts !== 'object' || Array.isArray(s.followUpDrafts) ||
        !Object.entries(s.followUpDrafts).every(([id, d]) => /^(root|turn)-\d+:/.test(id) &&
          text(d?.question) && typeof d.includeGroup === 'boolean')) throw new Error('Invalid session')
    const ids = new Set()
    for (const [i, root] of s.roots.entries()) {
      if (root.id !== 'root-' + (i + 1) || !text(root.question) || !text(root.markdown)) throw new Error('Invalid root')
      ids.add(root.id)
    }
    for (const [i, exchange] of s.exchanges.entries()) {
      if (exchange.id !== 'exchange-' + (i + 1) || !anchor(exchange.origin) ||
          !text(exchange.anchorId) || !Array.isArray(exchange.turns) || !exchange.turns.length) throw new Error('Invalid exchange')
      for (const turn of exchange.turns) {
        if (!Number.isSafeInteger(turn.number) || turn.number < 1 || turn.id !== 'turn-' + turn.number ||
            ids.has(turn.id) || !anchor(turn.anchor) || !['Explain', 'More details', 'Ask a question'].includes(turn.action) ||
            (turn.question !== undefined && !text(turn.question)) || typeof turn.includeGroup !== 'boolean' ||
            (turn.collapsed !== undefined && typeof turn.collapsed !== 'boolean') ||
            !['pending', 'ready', 'failed'].includes(turn.status) || !text(turn.markdown) ||
            (turn.status === 'ready' && !turn.markdown.trim()) ||
            (turn.error !== undefined && !text(turn.error))) throw new Error('Invalid turn')
        ids.add(turn.id)
      }
    }
    if (s.expandedExchangeId !== null && !s.exchanges.some(e => e.id === s.expandedExchangeId)) throw new Error('Invalid expanded exchange')
    return { snapshot: s, notice: 'Saved in this browser.' }
  } catch {
    return { snapshot: null, notice: 'The saved conversation could not be restored. You can start a new conversation.' }
  }
}

export function saveSession(snapshot) {
  try {
    if (snapshot) localStorage.setItem(key, JSON.stringify(snapshot))
    else localStorage.removeItem(key)
    return { ok: true, notice: 'Saved in this browser.' }
  } catch { return { ok: false, notice: unavailable } }
}
