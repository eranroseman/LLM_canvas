import { markRaw, reactive, watch } from 'vue'
import { parseDocument } from './document.js'
import { activeEvidence, buildSelectionRequest, locateAnchor, postChat } from './requests.js'

export function useConversation() {
  let turnNumber = 0
  function identity(anchor) {
    return anchor.itemId ?? [anchor.blockId, anchor.start, anchor.end].join('/')
  }
  function exchangeFor(anchor) {
    return locateAnchor(state, anchor)?.exchange ?? state.exchanges.find(entry => identity(entry.origin) === identity(anchor))
  }
  async function deliver(exchange, turn, payload) {
    const root = locateAnchor(state, exchange.origin).root
    turn.status = 'pending'
    try {
      const markdown = await postChat(payload)
      const doc = markRaw(parseDocument(turn.id, markdown))
      Object.assign(turn, { markdown, doc, status: 'ready' })
      state.sources.set(turn.id, { root, doc, exchange, turn })
      state.announcement = 'Answer ' + turn.number + ' received for ' + turn.action
    } catch (error) {
      turn.status = 'failed'
      turn.error = error.message
      state.announcement = error.message
    }
  }
  const state = reactive({
    selection: null, pendingExpansion: null, keyboardBlock: null, roots: [], dismissedIds: new Set(), pending: false, error: '',
    exchanges: [], sources: new Map(), expandedExchangeId: null, announcement: '',
    openExchange(exchange) {
      state.expandedExchangeId = exchange.id
      for (const turn of exchange.turns) turn.deferDisplay = false
    },
    setDismissed(itemId, dismissed) {
      if (!dismissed) { state.dismissedIds.delete(itemId); return }
      state.dismissedIds.add(itemId)
      const current = state.selection ?? state.pendingExpansion?.anchor
      const keyboardSource = state.keyboardBlock && Array.from(state.sources.values()).find(
        source => source.doc.blocks.has(state.keyboardBlock))
      const keyboardItem = keyboardSource?.doc.blocks.get(state.keyboardBlock)?.itemId
      if ((current && !locateAnchor(state, current)) ||
          (keyboardItem && !locateAnchor(state, keyboardSource.doc.items.get(keyboardItem)))) state.clearSelection()
      const open = state.exchanges.find(exchange => exchange.id === state.expandedExchangeId)
      if (open && !locateAnchor(state, open.origin)) state.expandedExchangeId = null
    },
    clearSelection() {
      state.selection = state.pendingExpansion = state.keyboardBlock = null
      window.getSelection()?.removeAllRanges()
    },
    async sendFollowUp(anchor, action, question, includeGroup = false) {
      const payload = buildSelectionRequest(state, anchor, action, question, includeGroup)
      if (!payload) { state.announcement = 'Select the passage again.'; return }
      let exchange = exchangeFor(anchor)
      if (!exchange) {
        const anchorId = payload.target.itemId ?? payload.target.owner?.itemId ?? anchor.blockId
        exchange = reactive({ id: 'exchange-' + (state.exchanges.length + 1), origin: anchor, anchorId, turns: [] })
        state.exchanges.push(exchange)
      }
      const turn = reactive({ id: 'turn-' + (++turnNumber), number: turnNumber, anchor, action, question, includeGroup, status: 'pending', markdown: '', doc: null })
      exchange.turns.push(turn)
      state.openExchange(exchange)
      state.clearSelection()
      await deliver(exchange, turn, payload)
    },
    async retry(turnId) {
      const exchange = state.exchanges.find(entry => entry.turns.some(turn => turn.id === turnId))
      const turn = exchange?.turns.find(entry => entry.id === turnId)
      if (turn?.status !== 'failed') return
      const payload = buildSelectionRequest(state, turn.anchor, turn.action, turn.question, turn.includeGroup)
      if (!payload) { turn.error = 'Select the passage again.'; return }
      await deliver(exchange, turn, payload)
    },
    async send(question) {
      if (state.pending || !question.trim()) return false
      state.pending = true
      state.error = ''
      try {
        const previous = state.roots.at(-1)
        const payload = previous ? {
          kind: 'reply', originQuestion: previous.question, question,
          active: activeEvidence(previous.doc, state.dismissedIds),
        } : { text: question }
        const markdown = await postChat(payload)
        const id = 'root-' + (state.roots.length + 1)
        state.roots.push({ id, question, markdown, doc: markRaw(parseDocument(id, markdown)) })
        const root = state.roots.at(-1)
        state.sources.set(id, { root, doc: root.doc })
        return true
      } catch (error) {
        state.error = error.message
        return false
      } finally {
        state.pending = false
      }
    },
  })
  watch(() => state.selection, anchor => {
    if (!anchor) return
    const saved = exchangeFor(anchor)
    if (saved) {
      state.openExchange(saved)
      return
    }
    const open = state.exchanges.find(exchange => exchange.id === state.expandedExchangeId)
    for (const turn of open?.turns ?? []) {
      if (turn.status === 'pending') turn.deferDisplay = true
    }
  }, { flush: 'sync' })
  return state
}
