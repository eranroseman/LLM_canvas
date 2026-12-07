<script setup>
import { computed, inject, nextTick, ref, watch } from 'vue'
import { locateAnchor } from '../chat/requests.js'
import ReplyContent from './ReplyContent.js'
const props = defineProps({ exchange: Object })
const state = inject('conversation')
const panel = ref(null)
function parentOf(turn) { return locateAnchor(state, turn.anchor)?.turn }
const visibleTurns = computed(() => props.exchange.turns.filter(turn => {
  if (!locateAnchor(state, turn.anchor)) return false
  for (let parent = parentOf(turn); parent; parent = parentOf(parent))
    if (parent.collapsed) return false
  return true
}))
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
function turnLabel(turn) {
  const target = locateAnchor(state, turn.anchor)?.target
  const text = (turn.question ?? turn.anchor.quote ?? target?.text ?? target?.cells?.[0]?.value ?? turn.action).trim().split(/\r?\n/, 1)[0]
  return text.length > 90 ? text.slice(0, 87).trimEnd() + '…' : text
}
function toggleTurn(turn) {
  state.clearSelection()
  turn.collapsed = !turn.collapsed
  if (!turn.collapsed) turn.deferDisplay = false
}
watch(() => state.revealTurnId, async id => {
  if (!props.exchange.turns.some(turn => turn.id === id)) return
  await nextTick()
  if (state.revealTurnId !== id) return
  const article = panel.value?.querySelector('[data-turn-id="' + id + '"]')
  const delivery = article?.querySelector('.exchange-delivery')
  const target = delivery ?? article?.querySelector('.reply-content')
  target?.scrollIntoView({ behavior: 'instant', block: delivery ? 'nearest' : 'start', inline: 'nearest' })
  state.revealTurnId = null
}, { immediate: true, flush: 'post' })
watch(() => props.exchange.turns.map(turn => [turn.id, turn.status]), (turns, previous) => {
  if (!expanded.value) return
  for (const [id, status] of turns) {
    const turn = props.exchange.turns.find(turn => turn.id === id)
    if (turn.collapsed || status === 'pending' || !previous?.some(([oldId, oldStatus]) => oldId === id && oldStatus === 'pending')) continue
    const article = panel.value?.querySelector('[data-turn-id="' + id + '"]')
    const box = article?.querySelector('.exchange-delivery')?.getBoundingClientRect()
    if (state.revealTurnId !== id && box && (box.bottom <= 0 || box.top >= innerHeight))
      props.exchange.turns.find(turn => turn.id === id).deferDisplay = true
    if (article?.querySelector('.stop-answer') === document.activeElement)
      nextTick(() => (article.querySelector('.retry-answer') ?? article.querySelector('.nested-toggle') ?? panel.value?.querySelector('.exchange-toggle'))?.focus({ preventScroll: true }))
  }
}, { flush: 'pre' })
function stop(turn) { state.cancel(turn.id) }
</script>

<template>
  <section ref="panel" class="exchange-panel" :data-exchange-id="exchange.id" data-selection-controls>
    <button class="exchange-toggle btn btn-sm btn-outline-success text-start" type="button" :aria-expanded="expanded"
            :aria-controls="exchange.id" @click="toggle">
      <i class="bi me-1" :class="expanded ? 'bi-chevron-down' : 'bi-chevron-right'" aria-hidden="true"></i>
      <span class="fw-semibold">{{ expanded ? 'Hide' : 'Show' }} {{ subject }}</span>
      <span class="ms-1">{{ ' ' + label }}</span>
    </button>
    <div :id="exchange.id" :hidden="!expanded">
      <article v-for="turn in expanded ? visibleTurns : []" :key="turn.id" class="exchange-turn" :class="{'nested-turn': parentOf(turn)}" :data-turn-id="turn.id">
        <button v-if="parentOf(turn)" type="button" class="nested-toggle btn btn-sm btn-outline-success text-start mb-2"
                :aria-expanded="!turn.collapsed" :aria-controls="turn.id + '-answer'" @click="toggleTurn(turn)">
          <i class="bi me-1" :class="turn.collapsed ? 'bi-chevron-right' : 'bi-chevron-down'" aria-hidden="true"></i>
          {{ turn.collapsed ? 'Show' : 'Hide' }} nested {{ turn.action === 'Explain' ? 'explanation' : 'follow-up' }}: {{ turnLabel(turn) }}
        </button>
        <div :id="turn.id + '-answer'" :hidden="turn.collapsed">
          <template v-if="!turn.collapsed">
            <strong class="exchange-question">{{ turn.question ?? turn.action }}</strong>
            <div v-if="turn.status === 'pending' || turn.deferDisplay" class="exchange-delivery">
              <template v-if="turn.status === 'pending'">
                <span>Waiting for answer…</span>
                <button type="button" class="stop-answer btn btn-sm btn-outline-secondary ms-2" @click="stop(turn)">Stop</button>
              </template>
              <button v-else type="button" class="btn btn-link p-0" @click="turn.deferDisplay = false">
                {{ turn.status === 'ready' ? 'Show answer' : 'Show request error' }}
              </button>
            </div>
            <ReplyContent v-else-if="turn.doc" :doc="turn.doc" />
            <div v-else>{{ turn.error }} <button type="button" class="retry-answer btn btn-sm btn-outline-success" @click="state.retry(turn.id)">Retry</button></div>
          </template>
        </div>
      </article>
    </div>
  </section>
</template>

<style>
.exchange-panel { margin-block: .5rem; max-inline-size: min(52rem, calc(100vw - 6rem)); }
.exchange-panel > button { max-width: 100%; overflow-wrap: anywhere; }
.exchange-turn { margin-block: .75rem; border-inline-start: 3px solid #c8ddd1; padding-inline-start: .85rem; }
.exchange-delivery { min-height: 2.75rem; display: flex; align-items: center; flex-wrap: wrap; gap: .25rem; }
.exchange-question { white-space: pre-wrap; overflow-wrap: anywhere; }
.nested-turn { margin-inline-start: .5rem; }
.nested-toggle { max-width: 100%; overflow-wrap: anywhere; }
</style>
