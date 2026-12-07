<script setup>
import { nextTick, provide, ref, watch } from 'vue'
import DrawSelection from './DrawSelection.vue'
import ReplyContent from './ReplyContent.js'
import { useConversation } from '../chat/conversation.js'

const conversation = useConversation()
provide('conversation', conversation)
const input = ref(null)
const stopButton = ref(null)
function submit() { conversation.send(conversation.draft) }
function stop() { conversation.cancel() }
watch(() => conversation.pending, (pending, previous) => {
  if (previous && !pending && document.activeElement === stopButton.value)
    nextTick(() => input.value?.focus({ preventScroll: true }))
}, { flush: 'pre' })
</script>

<template>
  <main class="chat mx-auto">
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <small class="session-notice">{{ conversation.storageNotice }}</small>
      <button v-if="conversation.roots.length || conversation.draft || conversation.pending" class="btn btn-sm btn-outline-secondary" type="button" @click="conversation.reset()">New conversation</button>
    </div>
    <p v-if="!conversation.roots.length" class="mb-3">Ask a question, then select part of the answer to explore it.</p>
    <DrawSelection v-if="conversation.roots.length" />
    <article v-for="root in conversation.roots" :key="root.id" class="card shadow-sm p-3 p-md-4 mb-4">
      <h2 class="h5 mb-3">{{ root.question }}</h2>
      <ReplyContent :doc="root.doc" />
    </article>
    <div role="status" aria-live="polite" class="visually-hidden">{{ conversation.announcement }}</div>
    <form class="card shadow-sm p-3 p-md-4" :aria-busy="conversation.pending" @submit.prevent="submit">
      <label for="inputText" class="form-label">{{ conversation.roots.length ? 'Continue the conversation' : 'What do you want to chat about?' }}</label>
      <div class="d-flex gap-2">
        <textarea ref="input" rows="2" @keydown.enter.exact="event => { if (!event.isComposing) { event.preventDefault(); submit() } }" id="inputText" v-model="conversation.draft" class="form-control" :placeholder="conversation.roots.length ? 'Ask a follow-up…' : 'e.g. What are some visualization papers on creativity?'" :readonly="conversation.pending" />
        <button class="btn btn-success" aria-label="Send" :disabled="conversation.pending || !conversation.draft.trim()">
          <i class="bi bi-arrow-right" aria-hidden="true"></i>
        </button>
      </div>
      <div v-if="conversation.pending" class="d-flex align-items-center gap-3 mt-2">
        <span>Waiting for answer…</span>
        <button ref="stopButton" type="button" class="btn btn-sm btn-outline-secondary" @click="stop">Stop</button>
      </div>
      <p v-if="conversation.error" role="alert" class="text-danger mt-2 mb-0">{{ conversation.error }}</p>
    </form>
  </main>
</template>

<style>
.chat { max-width: 58rem; margin-block: 2rem; }
.reply-content { min-width: 0; line-height: 1.65; overflow-wrap: anywhere; }
/* Cell selectors must stay anchored to their row across rowspans. */
.reply-content [data-block-id]:not(td):not(th) { position: relative; }
.reply-content p { max-width: 65ch; }
.table-region { min-width: 0; max-width: 100%; margin-block: 1rem; }
.table-scroll { position: relative; max-width: 100%; overflow-x: auto; scrollbar-color: #579773 #f4f7f5; }
.table-scroll:focus-visible { outline: 2px solid #256845; outline-offset: 2px; }
.table-hint { color: #40584a; font-size: .875rem; margin-block-end: .5rem; }
.reply-content table { width: 100%; border-collapse: collapse; overflow-wrap: break-word; }
.reply-content th, .reply-content td { padding: .6rem .75rem; border-bottom: 1px solid #dce1de; vertical-align: top; }
.reply-content tr > :is(th, td) { min-width: 8rem; }
.reply-content tr > :first-child { min-width: 14rem; }
.reply-content tr > :last-child:not(:first-child) { min-width: 16rem; }
.reply-content th { background: #f4f7f5; }
.reply-content blockquote { padding-inline-start: 1rem; border-inline-start: 3px solid #b7c9be; }
.reply-content pre { padding: .75rem; background: #f5f6f5; }
.source-pending { color: #256845; vertical-align: middle; }
.dismissed-item, .dismissed-item > :is(td, th) { color: #5f6368; background: #f1f3f4; }
.dismissed-item a { color: inherit; }
li.dismissed-item { padding: .5rem; border-radius: .375rem; }
.dismissed-status { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-block-start: .5rem; font-size: .85rem; }
.dismissed-status .btn { color: #40584a; }
.chat textarea { caret-color: #256845; }
.chat ::selection { background: #c5e5d0; color: #153f2a; }
@media (pointer: coarse) {
  .chat .btn { min-width: 2.75rem; min-height: 2.75rem; }
  .chat .form-control { min-height: 2.75rem; }
}
@media (prefers-reduced-motion: reduce) {
  .source-pending { animation: none; }
}
</style>
