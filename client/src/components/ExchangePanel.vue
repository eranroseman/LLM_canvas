<script setup>
import { computed, inject } from 'vue'
import { locateAnchor } from '../chat/requests.js'
import ReplyContent from './ReplyContent.js'
const props = defineProps({ exchange: Object })
const state = inject('conversation')
const expanded = computed(() => state.expandedExchangeId === props.exchange.id)
const label = computed(() => {
  const target = locateAnchor(state, props.exchange.origin)?.target
  return props.exchange.origin.quote ?? props.exchange.turns[0].question ??
    target?.text ?? target?.cells?.[0]?.value ?? props.exchange.turns[0].action
})
function toggle() {
  state.clearSelection()
  state.expandedExchangeId = expanded.value ? null : props.exchange.id
}
</script>

<template>
  <section class="exchange-panel" :data-exchange-id="exchange.id" data-selection-controls>
    <button class="btn btn-sm btn-outline-success" type="button" :aria-expanded="expanded"
            :aria-controls="exchange.id" @click="toggle">{{ label }}</button>
    <div v-if="expanded" :id="exchange.id">
      <article v-for="turn in exchange.turns" :key="turn.id" class="exchange-turn" :data-turn-id="turn.id">
        <strong class="exchange-question">{{ turn.question ?? turn.action }}</strong>
        <ReplyContent v-if="turn.doc" :doc="turn.doc" />
        <p v-else-if="turn.status === 'pending'">Waiting for answer…</p>
        <div v-else>{{ turn.error }} <button type="button" @click="state.retry(turn.id)">Retry</button></div>
      </article>
    </div>
  </section>
</template>

<style>
.exchange-panel { margin-block: .5rem; }
.exchange-turn { margin-block: .75rem; border-inline-start: 3px solid #c8ddd1; padding-inline-start: .85rem; }
.exchange-question { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
