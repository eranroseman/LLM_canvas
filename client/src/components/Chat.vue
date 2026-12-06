<script setup>
import { provide } from 'vue'
import DrawSelection from './DrawSelection.vue'
import ReplyContent from './ReplyContent.js'
import { useConversation } from '../chat/conversation.js'

const conversation = useConversation()
provide('conversation', conversation)
function submit() { conversation.send(conversation.draft) }
</script>

<template>
  <main class="chat mx-auto">
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <small class="session-notice">{{ conversation.storageNotice }}</small>
      <button v-if="conversation.roots.length || conversation.draft || conversation.pending" class="btn btn-sm btn-outline-secondary" type="button" @click="conversation.reset()">New conversation</button>
    </div>
    <DrawSelection v-if="conversation.roots.length" />
    <article v-for="root in conversation.roots" :key="root.id" class="card shadow-sm p-3 p-md-4 mb-4">
      <h2 class="h5 mb-3">{{ root.question }}</h2>
      <ReplyContent :doc="root.doc" />
    </article>
    <div role="status" aria-live="polite" class="visually-hidden">{{ conversation.announcement }}</div>
    <form class="card shadow-sm p-3 p-md-4" @submit.prevent="submit">
      <label for="inputText" class="form-label">{{ conversation.roots.at(-1)?.question ?? 'What do you want to chat about?' }}</label>
      <div class="d-flex gap-2">
        <textarea rows="1" @keydown.enter.exact="event => { if (!event.isComposing) { event.preventDefault(); submit() } }" id="inputText" v-model="conversation.draft" class="form-control" placeholder="Type something..." :readonly="conversation.pending" />
        <button class="btn btn-success" aria-label="Send" :disabled="conversation.pending || !conversation.draft.trim()">
          <i class="bi bi-arrow-right" aria-hidden="true"></i>
        </button>
      </div>
      <p v-if="conversation.error" role="alert" class="text-danger mt-2 mb-0">{{ conversation.error }}</p>
    </form>
  </main>
</template>

<style>
.chat { max-width: 58rem; margin-block: 2rem; }
.reply-content { overflow-x: auto; line-height: 1.65; overflow-wrap: anywhere; }
.reply-content p { max-width: 76ch; }
.reply-content table { width: 100%; margin-block: 1rem; border-collapse: collapse; }
.reply-content th, .reply-content td { padding: .6rem .75rem; border-bottom: 1px solid #dce1de; vertical-align: top; }
.reply-content th { background: #f4f7f5; }
.reply-content blockquote { padding-inline-start: 1rem; border-inline-start: 3px solid #b7c9be; }
.reply-content pre { padding: .75rem; background: #f5f6f5; }
</style>
