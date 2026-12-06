<script setup>
import { computed, inject } from 'vue'
import { locateAnchor } from '../chat/requests.js'
import ReplyContent from './ReplyContent.js'
const props = defineProps({ exchange: Object })
const state = inject('conversation')
const visibleTurns = computed(() => props.exchange.turns.filter(turn => locateAnchor(state, turn.anchor)))
const expanded = computed(() => state.expandedExchangeId === props.exchange.id)
const subject = computed(() => props.exchange.turns[0].action === 'Explain' ? 'explanation' : 'follow-up')
const label = computed(() => {
  const target = locateAnchor(state, props.exchange.origin)?.target
  const full = props.exchange.origin.quote ?? props.exchange.turns[0].question ??
    target?.text ?? target?.cells?.[0]?.value ?? props.exchange.turns[0].action
  const firstLine = full.trim().split(/\r?\n/, 1)[0]
  return firstLine.length > 90 ? firstLine.slice(0, 87).trimEnd() + '…' : firstLine
})
function toggle() {
  state.clearSelection()
  if (expanded.value) state.expandedExchangeId = null
  else state.openExchange(props.exchange)
}
</script>

<template>
  <section class="exchange-panel" :data-exchange-id="exchange.id" data-selection-controls>
    <button class="btn btn-sm btn-outline-success text-start" type="button" :aria-expanded="expanded"
            :aria-controls="exchange.id" @click="toggle">
      <i class="bi me-1" :class="expanded ? 'bi-chevron-down' : 'bi-chevron-right'" aria-hidden="true"></i>
      <span class="fw-semibold">{{ expanded ? 'Hide' : 'Show' }} {{ subject }}</span>
      <span class="ms-1">{{ ' ' + label }}</span>
    </button>
    <div :id="exchange.id" :hidden="!expanded">
      <article v-for="turn in expanded ? visibleTurns : []" :key="turn.id" class="exchange-turn" :data-turn-id="turn.id">
        <strong class="exchange-question">{{ turn.question ?? turn.action }}</strong>
        <div v-if="turn.status === 'pending' || turn.deferDisplay" class="exchange-delivery">
          <span v-if="turn.status === 'pending'">Waiting for answer…</span>
          <button v-else type="button" class="btn btn-link p-0" @click="turn.deferDisplay = false">
            {{ turn.status === 'ready' ? 'Show answer' : 'Show request error' }}
          </button>
        </div>
        <ReplyContent v-else-if="turn.doc" :doc="turn.doc" />
        <div v-else>{{ turn.error }} <button type="button" @click="state.retry(turn.id)">Retry</button></div>
      </article>
    </div>
  </section>
</template>

<style>
.exchange-panel { margin-block: .5rem; }
.exchange-turn { margin-block: .75rem; border-inline-start: 3px solid #c8ddd1; padding-inline-start: .85rem; }
.exchange-delivery { height: 2rem; }
.exchange-question { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
