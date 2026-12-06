<script setup>
import {inject, onMounted, onBeforeUnmount, ref, shallowRef} from 'vue'
import {anchorFromStroke} from '../chat/selection.js'

const conversation = inject('conversation')
const enabled = ref(false)
const points = shallowRef([])
const hint = ref('')
let stroke = null
function clear() {
  const previous = stroke
  stroke = null
  points.value = []
  if (previous?.source.hasPointerCapture(previous.id)) previous.source.releasePointerCapture(previous.id)
}
function toggle() {
  clear()
  enabled.value = !enabled.value
  conversation.clearSelection()
  hint.value = ''
}
function down(event) {
  if (!enabled.value || stroke || event.button !== 0 || !['mouse','pen'].includes(event.pointerType)) return
  const source = event.target.closest('[data-source-id]')
  const controls = event.target.closest('[data-selection-controls],button,input,textarea')
  if (!source || (controls && source.contains(controls))) return
  event.preventDefault()
  conversation.clearSelection()
  stroke = {id:event.pointerId,source}
  source.setPointerCapture(event.pointerId)
  points.value = [{x:event.clientX,y:event.clientY}]
}
function move(event) {
  if (event.pointerId === stroke?.id) points.value = [...points.value,{x:event.clientX,y:event.clientY}]
}
function up(event) {
  if (event.pointerId !== stroke?.id) return
  move(event)
  const {source} = stroke
  const doc = conversation.sources.get(source.dataset.sourceId)?.doc
  const anchor = doc && anchorFromStroke(points.value,source,doc)
  clear()
  conversation.selection = anchor
  hint.value = anchor ? 'Circle again to change the selection.' : 'Try circling one passage again.'
}
function cancel(event) {
  if (event.pointerId !== stroke?.id) return
  clear()
  hint.value = 'Try circling one passage again.'
}
function preventDrawNavigation(event) {
  if (enabled.value && ['mouse','pen'].includes(event.pointerType) && event.target.closest('[data-block-id] a'))
    event.preventDefault()
}
const listeners = {pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,lostpointercapture:cancel}
onMounted(() => {
  document.addEventListener('click',preventDrawNavigation,true)
  for (const [type,handle] of Object.entries(listeners)) document.addEventListener(type,handle)
})
onBeforeUnmount(() => {
  document.removeEventListener('click',preventDrawNavigation,true)
  clear()
  for (const [type,handle] of Object.entries(listeners)) document.removeEventListener(type,handle)
})
</script>
<template>
  <div class="draw-selection mb-2 d-flex align-items-center gap-2">
    <button type="button" class="btn btn-sm btn-outline-success flex-shrink-0" :aria-pressed="enabled" @click="toggle">Draw to select</button>
    <small role="status">
      {{ enabled ? `Drawing on. ${hint || 'Circle a passage with a mouse or pen.'}` : 'Use a row or item circle to select it, or highlight text.' }}
    </small>
  </div>
  <Teleport to="body">
    <svg v-if="points.length" class="draw-outline" aria-hidden="true">
      <polyline :points="points.map(p => p.x+','+p.y).join(' ')" fill="none" stroke="#256845" stroke-width="3"/>
    </svg>
  </Teleport>
</template>
<style scoped>
.draw-outline { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 8; }
button[aria-pressed=true] { background: #186743; color: white; }
</style>
