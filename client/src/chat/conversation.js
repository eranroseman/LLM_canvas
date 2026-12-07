import { markRaw, reactive, watch } from 'vue'
import { parseDocument } from './document.js'
import { activeEvidence, buildSelectionRequest, locateAnchor, postChat } from './requests.js'
import { resolveTarget } from './selection.js'
import { loadSession, saveSession } from './session.js'

export function useConversation() {
  let turnNumber = 0
  const requests = new Map()
  const interrupted = 'The request was interrupted when the page closed. Your question is kept; try again.'
  function begin(id) {
    const controller = new AbortController()
    requests.set(id, controller)
    return controller
  }
  function identity(anchor) {
    return anchor.itemId ?? [anchor.blockId, anchor.start, anchor.end].join('/')
  }
  function exchangeFor(anchor) {
    return locateAnchor(state, anchor)?.exchange ?? state.exchanges.find(entry => identity(entry.origin) === identity(anchor))
  }
  async function deliver(exchange, turn, payload) {
    const root = locateAnchor(state, exchange.origin).root
    const controller = begin(turn.id)
    turn.status = 'pending'
    turn.error = ''
    state.announcement = 'Waiting for follow-up ' + turn.number + ' (' + turn.action + ')…'
    try {
      const markdown = await postChat(payload, controller.signal)
      if (requests.get(turn.id) !== controller) return false
      const doc = markRaw(parseDocument(turn.id, markdown))
      Object.assign(turn, { markdown, doc, status: 'ready' })
      state.sources.set(turn.id, { root, doc, exchange, turn })
      state.announcement = 'Answer ' + turn.number + ' received for ' + turn.action
      const draft = state.followUpDrafts[identity(turn.anchor)]
      if (turn.action === 'Ask a question' && draft?.question === turn.question && draft.includeGroup === turn.includeGroup)
        Object.assign(draft, { question: '', includeGroup: false })
      return true
    } catch (error) {
      if (requests.get(turn.id) !== controller) return false
      turn.status = 'failed'
      turn.error = error.message
      state.announcement = error.message
      return false
    } finally {
      if (requests.get(turn.id) === controller) requests.delete(turn.id)
    }
  }
  const state = reactive({
    selection: null, pendingExpansion: null, keyboardBlock: null, roots: [], dismissedIds: new Set(), pending: false, error: '',
    exchanges: [], sources: new Map(), expandedExchangeId: null, announcement: '',
    draft: '', followUpDrafts: {}, storageNotice: '', revealTurnId: null,
    draftFor(anchor) {
      const id = identity(anchor)
      state.followUpDrafts[id] ??= { question: '', includeGroup: false }
      return state.followUpDrafts[id]
    },
    cancel(turnId = 'main') {
      const controller = requests.get(turnId)
      if (!controller) return
      requests.delete(turnId)
      controller.abort()
      const message = 'Request stopped. Your question is kept; you can try again.'
      if (turnId === 'main') { state.pending = false; state.error = message }
      else {
        const turn = state.exchanges.flatMap(e => e.turns).find(t => t.id === turnId)
        if (turn) Object.assign(turn, { status: 'failed', error: message })
      }
      state.announcement = message
    },
    reset() {
      const controllers = [...requests.values()]
      requests.clear()
      for (const controller of controllers) controller.abort()
      state.clearSelection()
      Object.assign(state, { roots: [], exchanges: [], sources: new Map(), dismissedIds: new Set(),
        draft: '', followUpDrafts: {}, expandedExchangeId: null, pending: false, error: '', revealTurnId: null,
        announcement: 'New conversation started.' })
      turnNumber = 0
      state.storageNotice = saveSession(null).notice
    },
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
      if (!payload) { state.announcement = 'Select the passage again.'; return false }
      let exchange = exchangeFor(anchor)
      if (!exchange) {
        const anchorId = payload.target.itemId ?? payload.target.owner?.itemId ?? anchor.blockId
        exchange = reactive({ id: 'exchange-' + (state.exchanges.length + 1), origin: anchor, anchorId, turns: [] })
        state.exchanges.push(exchange)
      }
      const turn = reactive({ id: 'turn-' + (++turnNumber), number: turnNumber, anchor, action, question, includeGroup, status: 'pending', markdown: '', doc: null, collapsed: false })
      exchange.turns.push(turn)
      state.revealTurnId = turn.id
      state.openExchange(exchange)
      state.clearSelection()
      return await deliver(exchange, turn, payload)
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
      const controller = begin('main')
      state.draft = question
      state.pending = true
      state.error = ''
      state.announcement = 'Waiting for answer…'
      try {
        const previous = state.roots.at(-1)
        const payload = previous ? {
          kind: 'reply', originQuestion: previous.question, question,
          active: activeEvidence(previous.doc, state.dismissedIds),
        } : { text: question }
        const markdown = await postChat(payload, controller.signal)
        if (requests.get('main') !== controller) return false
        const id = 'root-' + (state.roots.length + 1)
        state.roots.push({ id, question, markdown, doc: markRaw(parseDocument(id, markdown)) })
        const root = state.roots.at(-1)
        state.sources.set(id, { root, doc: root.doc })
        if (state.draft === question) state.draft = ''
        state.announcement = 'Answer ' + state.roots.length + ' received.'
        return true
      } catch (error) {
        if (requests.get('main') !== controller) return false
        state.error = error.message
        state.announcement = error.message
        return false
      } finally {
        if (requests.get('main') === controller) { requests.delete('main'); state.pending = false }
      }
    },
  })
  function snapshot() {
    return {
      version: 1, roots: state.roots.map(({ id, question, markdown }) => ({ id, question, markdown })),
      exchanges: state.exchanges.map(({ id, origin, anchorId, turns }) => ({ id, origin, anchorId,
        turns: turns.map(({ id, number, anchor, action, question, includeGroup, status, markdown, error, collapsed }) =>
          ({ id, number, anchor, action, question, includeGroup, status, markdown, error, collapsed })),
      })), dismissedIds: [...state.dismissedIds], draft: state.draft,
      followUpDrafts: Object.fromEntries(Object.entries(state.followUpDrafts).map(([id, d]) =>
        [id, { question: d.question, includeGroup: d.includeGroup }])),
      expandedExchangeId: state.expandedExchangeId, pending: state.pending, error: state.error,
    }
  }
  function persist() {
    const saved = snapshot()
    const hasWork = saved.roots.length || saved.draft || Object.values(saved.followUpDrafts).some(d => d.question || d.includeGroup)
    state.storageNotice = saveSession(hasWork ? saved : null).notice
  }
  const loaded = loadSession()
  state.storageNotice = loaded.notice
  if (loaded.snapshot) {
    try {
      const saved = loaded.snapshot
      state.roots = saved.roots.map(root => ({ ...root, doc: markRaw(parseDocument(root.id, root.markdown)) }))
      for (const root of state.roots) state.sources.set(root.id, { root, doc: root.doc })
      function sourceFor(anchor) {
        return [...state.sources.values()].find(s => s.doc.items.has(anchor.itemId) || s.doc.blocks.has(anchor.blockId))
      }
      state.exchanges = saved.exchanges.map(exchange => ({ ...exchange, turns: exchange.turns.map(turn => ({ ...turn, doc: null, collapsed: turn.collapsed ?? false })) }))
      for (const exchange of state.exchanges) {
        const origin = sourceFor(exchange.origin)
        const target = origin && resolveTarget(exchange.origin, origin.doc, new Set())
        if (!target || origin.turn || exchange.anchorId !== (target.itemId ?? target.owner?.itemId ?? target.blockId)) throw new Error('Invalid origin')
        for (const turn of exchange.turns) {
          turnNumber = Math.max(turnNumber, turn.number)
          if (turn.status === 'ready') {
            turn.doc = markRaw(parseDocument(turn.id, turn.markdown))
            state.sources.set(turn.id, { root: origin.root, doc: turn.doc, exchange, turn })
          } else if (turn.status === 'pending') Object.assign(turn, { status: 'failed', error: interrupted })
        }
      }
      function validate(anchor, root, exchange, seen = new Set()) {
        const source = sourceFor(anchor)
        if (!source || source.root !== root || !resolveTarget(anchor, source.doc, new Set())) throw new Error('Invalid anchor')
        if (source.turn) {
          if (seen.has(source.turn.id) || source.exchange !== exchange) throw new Error('Invalid ancestry')
          seen.add(source.turn.id)
          validate(source.turn.anchor, root, exchange, seen)
        }
      }
      for (const exchange of state.exchanges) {
        const root = sourceFor(exchange.origin).root
        for (const turn of exchange.turns) validate(turn.anchor, root, exchange)
      }
      if (!saved.dismissedIds.every(id => [...state.sources.values()].some(s => s.doc.items.has(id)))) throw new Error('Invalid dismissal')
      Object.assign(state, { dismissedIds: new Set(saved.dismissedIds), draft: saved.draft,
        followUpDrafts: saved.followUpDrafts, expandedExchangeId: saved.expandedExchangeId,
        error: saved.pending ? interrupted : saved.error })
      persist()
    } catch {
      Object.assign(state, { roots: [], exchanges: [], sources: new Map() })
      turnNumber = 0
      state.storageNotice = 'The saved conversation could not be restored. You can start a new conversation.'
    }
  }
  watch(snapshot, persist, { deep: true })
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
