import { markRaw, reactive } from 'vue'
import { parseDocument } from './document.js'
import { activeEvidence, postChat } from './requests.js'

export function useConversation() {
  const state = reactive({
    selection: null, pendingExpansion: null, keyboardBlock: null, roots: [], dismissedIds: new Set(), pending: false, error: '',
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
        return true
      } catch (error) {
        state.error = error.message
        return false
      } finally {
        state.pending = false
      }
    },
  })
  return state
}
