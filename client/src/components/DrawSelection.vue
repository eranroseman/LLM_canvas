<script setup>
import {inject, onMounted, onBeforeUnmount, ref, shallowRef, watch} from 'vue'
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
watch(enabled, value => document.body.classList.toggle('drawing-selection-active', value), {flush:'sync'})
function down(event) {
  if (!enabled.value || stroke || event.button !== 0 || !['mouse','pen','touch'].includes(event.pointerType)) return
  if (event.target.closest('button,input,textarea,select,label')) return
  const surface = event.target.closest('[data-source-id],.exchange-turn,.chat > article')
  const source = surface?.matches('[data-source-id]') ? surface : surface?.querySelector('[data-source-id]')
  const controls = event.target.closest('[data-selection-controls]')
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
  hint.value = anchor ? 'Selection ready. Circle again to change it.' : 'No text selected. Close the circle around one passage.'
}
function cancel(event) {
  if (event.pointerId !== stroke?.id) return
  clear()
  hint.value = 'Drawing interrupted. Try again.'
}
function preventDrawNavigation(event) {
  if (enabled.value && event.detail > 0 && event.target.closest('[data-block-id] a'))
    event.preventDefault()
}
const listeners = {pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,lostpointercapture:cancel}
onMounted(() => {
  document.addEventListener('click',preventDrawNavigation,true)
  for (const [type,handle] of Object.entries(listeners)) document.addEventListener(type,handle)
})
onBeforeUnmount(() => {
  document.removeEventListener('click',preventDrawNavigation,true)
  document.body.classList.remove('drawing-selection-active')
  clear()
  for (const [type,handle] of Object.entries(listeners)) document.removeEventListener(type,handle)
})
</script>
<template>
  <div class="draw-selection mb-3 d-flex flex-wrap align-items-center gap-2">
    <div class="form-check form-switch draw-switch">
      <input id="drawSelection" type="checkbox" role="switch" class="form-check-input" :checked="enabled" :aria-checked="enabled" aria-describedby="drawHint" @change="toggle">
      <label class="form-check-label" for="drawSelection">Draw to select</label>
    </div>
    <small id="drawHint" class="draw-hint" role="status">
      {{ enabled ? `Drawing on. ${hint || 'Circle one passage. Turn off to highlight or scroll.'}` : 'Drawing off. Highlight text or select a row or item.' }}
    </small>
  </div>
  <Teleport to="body">
    <svg v-if="points.length" class="draw-outline" aria-hidden="true">
      <polyline :points="points.map(p => p.x+','+p.y).join(' ')" fill="none" stroke="#256845" stroke-width="3"/>
    </svg>
  </Teleport>
</template>
<style>
.draw-outline { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 8; }
.draw-switch { display: flex; align-items: center; gap: .65rem; padding: 0; margin: 0; min-height: 2.75rem; flex-shrink: 0; }
.draw-switch .form-check-input { float: none; margin: 0; width: 2.5rem; height: 1.4rem; cursor: pointer; }
.draw-switch .form-check-input:checked { background-color: #198754; border-color: #198754; }
.draw-switch label { display: flex; align-items: center; min-height: 2.75rem; cursor: pointer; }
.draw-hint { flex: 1 1 24rem; display: flex; align-items: center; min-height: 3em; line-height: 1.5; }
.drawing-selection-active .chat > article, .drawing-selection-active [data-source-id] {
  user-select: none; -webkit-user-select: none; touch-action: none; cursor: crosshair;
}
.drawing-selection-active [data-block-id] { cursor: crosshair; }
.drawing-selection-active [data-source-id] * { touch-action: none; }
</style>
