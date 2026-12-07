<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { passageRange, resolveTarget } from '../chat/selection.js'
import { selectionScope } from '../chat/requests.js'

const props = defineProps({ doc: Object, source: Object })
const conversation = inject('conversation')
const composing = ref(false)
const composer = ref(null)
const questionButton = ref(null)
const editor = ref(null)
const panel = ref(null)
const rects = ref([])
const position = ref({})
let returnFocus = null
const keyboard = computed(() => props.doc.blocks.get(conversation.keyboardBlock))
const anchor = computed(() => {
  const selected = conversation.selection
  if (props.doc.blocks.has(selected?.blockId) || props.doc.items.has(selected?.itemId)) return selected
  return null
})
const candidate = computed(() => {
  const pending = conversation.pendingExpansion
  return props.doc.items.has(pending?.anchor.itemId) ? pending : null
})
const target = computed(() => resolveTarget(anchor.value, props.doc, conversation.dismissedIds))
const draft = computed(() => anchor.value ? conversation.draftFor(anchor.value) : null)
const scope = computed(() => anchor.value && selectionScope(conversation, anchor.value))
const scopeLabel = computed(() => {
  const s = scope.value
  if (!s) return ''
  const paper = s.kind === 'row' && s.active.some(entry => entry.cells?.some(cell => /paper|title/i.test(cell.label)))
  const noun = paper ? 'paper' : s.kind === 'row' ? 'row' : 'item'
  return `Include all ${s.count} ${noun}${s.count === 1 ? '' : 's'} in ${s.fromExchange ? 'the original' : 'this'} ${s.kind === 'row' ? 'table' : 'list'}`
})
const label = computed(() => {
  const value = target.value
  return value?.quote ?? value?.text ?? value?.cells?.map(cell => cell.value).join(' · ')
})

watch(anchor, () => {
  returnFocus = null
  composing.value = false
})
async function ask() {
  composing.value = true
  await nextTick()
  composer.value?.focus({ preventScroll: true })
}
async function cancelQuestion() {
  composing.value = false
  await nextTick()
  questionButton.value?.focus({ preventScroll: true })
}
function send(action) {
  conversation.sendFollowUp(anchor.value, action, composing.value ? draft.value.question : undefined,
    Boolean(composing.value && scope.value && draft.value.includeGroup))
  if (!conversation.selection) restoreFocus()
}
function readKeyboard() {
  const { selectionStart: start, selectionEnd: end, value } = editor.value
  const quote = value.slice(start, end)
  conversation.selection = quote.trim() ? { kind: 'phrase', blockId: keyboard.value.blockId, start, end, quote } : null
}
const expansion = computed(() => target.value?.owner ??
  resolveTarget(candidate.value?.anchor, props.doc, conversation.dismissedIds))
function expand() {
  const { kind, itemId } = expansion.value
  conversation.pendingExpansion = null
  conversation.selection = { kind, itemId }
  conversation.keyboardBlock = null
  window.getSelection()?.removeAllRanges()
  focusPanel()
}
async function focusPanel(trigger = null) {
  await nextTick()
  returnFocus = trigger
  panel.value?.focus({ preventScroll: true })
}
defineExpose({ focusPanel })

function restoreFocus() {
  if (panel.value?.contains(document.activeElement)) returnFocus?.focus({ preventScroll: true })
}

function layout() {
  const selection = anchor.value ?? candidate.value?.anchor
  const id = selection?.blockId ?? selection?.itemId ?? keyboard.value?.blockId
  if (!id || !props.source || !panel.value) { rects.value = []; return }
  const attr = selection?.itemId ? 'data-item-id' : 'data-block-id'
  const element = props.source.querySelector('[' + attr + '="' + CSS.escape(id) + '"]')
  if (!element) return
  const range = candidate.value?.range ?? (target.value?.kind === 'phrase' && passageRange(element, selection))
  const boxes = range ? Array.from(range.getClientRects()).filter(box => box.width && box.height) : []
  const sourceBox = props.source.getBoundingClientRect()
  rects.value = boxes.map(box => ({
    left: Math.max(box.left, sourceBox.left), top: Math.max(box.top, sourceBox.top),
    width: Math.max(0, Math.min(box.right, sourceBox.right) - Math.max(box.left, sourceBox.left)),
    height: Math.max(0, Math.min(box.bottom, sourceBox.bottom) - Math.max(box.top, sourceBox.top)),
  }))
  const selector = selection?.itemId && element.querySelector('.item-selector[aria-pressed="true"]')
  const box = boxes.at(-1) ?? (selector || element).getBoundingClientRect()
  const left = Math.max(8, selector ? box.right + 6 : box.left)
  const available = innerWidth - left - 8
  panel.value.style.maxWidth = selector && available >= 160 ? `min(30rem, ${available}px)` : ''
  const { width, height } = panel.value.getBoundingClientRect()
  const below = box.bottom + 6
  const top = below + height <= innerHeight ? below : box.top - height - 6
  position.value = {
    left: Math.max(8, Math.min(left, innerWidth - width - 8)) + 'px',
    top: Math.max(8, Math.min(top, innerHeight - height - 8)) + 'px',
    visibility: box.bottom < 0 || box.top > innerHeight ? 'hidden' : 'visible',
  }
}
const observer = new ResizeObserver(layout)
watch([panel, () => props.source], ([toolbar, source]) => {
  observer.disconnect()
  if (toolbar) {
    observer.observe(toolbar)
    observer.observe(document.body)
  }
  if (source) observer.observe(source)
  layout()
}, { flush: 'post' })
watch([anchor, keyboard, candidate], layout, { flush: 'post' })
watch(keyboard, async block => {
  if (!block) return
  await nextTick()
  layout()
  await nextTick()
  editor.value?.focus({ preventScroll: true })
})
let outsidePress = null
function recordPress(event) {
  outsidePress = panel.value && !panel.value.contains(event.target)
    ? { x: event.clientX, y: event.clientY, selection: conversation.selection }
    : null
}
function outsideClick(event) {
  const press = outsidePress
  outsidePress = null
  if (!press || !panel.value || panel.value.contains(event.target) || press.selection !== conversation.selection) return
  if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) return
  if (event.target.closest('button[data-selection-controls], [data-selection-controls] button')) return
  // A drag or double-click can finish with a click and a new native selection.
  const native = window.getSelection()
  if (!native.isCollapsed && props.source?.contains(native.anchorNode) && props.source.contains(event.target)) return
  conversation.clearSelection()
}
function escape(event) {
  if (!panel.value || event.key !== 'Escape' || event.isComposing) return
  restoreFocus()
  conversation.clearSelection()
}
onMounted(() => {
  document.addEventListener('pointerdown', recordPress, true)
  document.addEventListener('click', outsideClick, true)
  document.addEventListener('keydown', escape)
  window.addEventListener('scroll', layout, true)
  window.addEventListener('resize', layout)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', recordPress, true)
  document.removeEventListener('click', outsideClick, true)
  document.removeEventListener('keydown', escape)
  observer.disconnect()
  window.removeEventListener('scroll', layout, true)
  window.removeEventListener('resize', layout)
})
</script>

<template>
  <Teleport to="body">
    <div v-for="(box, i) in rects" :key="i" aria-hidden="true" class="passage-highlight"
         :style="{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'}" />
    <section v-if="anchor || keyboard || candidate" ref="panel" data-selection-controls class="selection-actions"
             aria-label="Selection actions" tabindex="-1" :style="position">
      <textarea v-if="keyboard && !composing" ref="editor" class="form-control" aria-label="Select passage" readonly
                :value="keyboard.text" @select="readKeyboard" @keyup="readKeyboard" />
      <output v-if="target" aria-label="Selected reference">{{ label }}</output>
      <output v-else-if="candidate && expansion" aria-label="Selected text">{{ candidate.quote }}</output>
      <span v-else-if="anchor || candidate" role="status">Select the passage again.</span>
      <button v-if="expansion && !composing" type="button" class="btn btn-sm btn-light" @click="expand">
        {{ expansion.kind === 'row' ? 'Use whole row' : 'Use whole item' }}
      </button>
      <div v-if="target && !composing" class="selection-buttons">
        <button type="button" class="btn btn-sm btn-success" @click="send(target.kind === 'phrase' ? 'Explain' : 'More details')">
          {{ target.kind === 'phrase' ? 'Explain' : 'More details' }}
        </button>
        <button ref="questionButton" type="button" class="btn btn-sm btn-outline-success" @click="ask">Write a question</button>
        <button v-if="target.itemId" type="button" class="btn btn-sm btn-link text-secondary"
                @click="conversation.setDismissed(target.itemId, true)">Not relevant</button>
      </div>
      <form v-if="target && composing" @submit.prevent="send('Ask a question')">
        <label for="selectionQuestion" class="form-label mb-1">Your question</label>
        <textarea id="selectionQuestion" ref="composer" v-model="draft.question" class="form-control" rows="3" placeholder="What would you like to know about this selection?" />
        <label v-if="scope" class="scope-choice"><input v-model="draft.includeGroup" type="checkbox"> <span>{{ scopeLabel }}</span></label>
        <div class="selection-buttons mt-2">
          <button class="btn btn-sm btn-success" :disabled="!draft.question.trim()">Send question</button>
          <button class="btn btn-sm btn-light" type="button" @click="cancelQuestion">Cancel</button>
        </div>
      </form>
      <details v-if="target" class="selection-help">
        <summary>How follow-ups work</summary>
        <p>Explain and More details request an answer immediately. Write a question lets you choose what to ask before sending.</p>
        <p>Answers use this reply and any source passage you paste. Papers are not looked up automatically.</p>
        <p v-if="target.itemId">Not relevant excludes this item from future follow-ups in this conversation. You can undo it.</p>
      </details>
    </section>
  </Teleport>
</template>

<style>
.select-block { position: absolute; inset-block-start: 0; inset-inline-end: 0; opacity: 0; pointer-events: none; }
.reply-content :is(td, th) > .select-block { inset-block-start: auto; inset-inline-end: auto; }
.select-block:focus-visible { z-index: 2; opacity: 1; pointer-events: auto; background: white; color: #174b38; }
.select-block::after { content: 'Select text'; }
li.item-selector-host, .reply-content tbody tr[data-item-id] { position: relative; }
.reply-content :is(td, th).item-selector-host { padding-inline-start: 2.25rem; }
li.item-selector-host { min-block-size: 1.75rem; padding-inline-start: 2rem; }
ul > li.item-selector-host { padding-inline-start: 0; }
ul > li.item-selector-host::marker { color: transparent; }
ul > li.item-selector-host > .item-selector { inset-inline-start: -1.875rem; }
.item-selector { position: absolute; inset-block-start: .05rem; inset-inline-start: .125rem;
  display: grid; place-items: center; width: 1.75rem; height: 1.75rem; padding: 0; cursor: pointer;
  color: #256845; background: transparent; border: 0; border-radius: 50%; }
:is(td, th) > .item-selector { inset-block-start: .5rem; }
.item-selector::before { content: ''; width: .9rem; height: .9rem; border: 2px solid currentColor; border-radius: 50%; }
.item-selector:hover { background: #e1f1e6; }
.item-selector:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
.item-selector[aria-pressed=true]::before { background: currentColor; box-shadow: inset 0 0 0 2px white; }
.selected-item { background: #e1f1e6; outline: 2px solid #579773; outline-offset: -2px; }
.passage-highlight { position: fixed; pointer-events: none; background: rgb(49 147 82 / 22%); z-index: 2; }
.selection-actions { position: fixed; z-index: 5; display: grid; gap: .45rem; justify-items: start;
  width: min(30rem, calc(100vw - 16px)); max-width: calc(100vw - 16px); max-height: 60vh; overflow: auto;
  padding: .65rem; border: 1px solid #b5cabe; border-radius: .5rem; background: white;
  box-shadow: 0 .15rem .6rem #1d382326; }
.selection-actions output { font-size: .9rem; line-height: 1.4; overflow-wrap: anywhere; white-space: pre-wrap;
  max-height: 6em; overflow: auto; }
.selection-actions > *, .selection-actions form { min-width: 0; max-width: 100%; }
.selection-actions form, .selection-actions textarea { width: 100%; }
.selection-actions textarea { min-width: 0; }
.selection-actions output { width: 100%; }
.selection-buttons { display: flex; flex-wrap: wrap; gap: .5rem; }
.scope-choice { display: flex; align-items: center; gap: .5rem; margin-block-start: .5rem; }
.scope-choice input { flex: 0 0 auto; }
.selection-help { width: 100%; color: #40584a; font-size: .85rem; line-height: 1.4; }
.selection-help summary { width: fit-content; padding-block: .25rem; cursor: pointer; }
.selection-help summary:focus-visible { outline: 2px solid #256845; outline-offset: 2px; }
.selection-help p { margin: .5rem 0 0; }
@media (pointer: coarse) {
  .item-selector { width: 2.75rem; height: 2.75rem; }
  .reply-content :is(td, th).item-selector-host { padding-inline-start: 3.25rem; }
  .reply-content :is(td, th) { padding-block: .85rem; }
  li.item-selector-host { min-block-size: 2.75rem; padding-inline-start: 3rem; }
  .reply-content ul { padding-inline-start: 3rem; }
  ul > li.item-selector-host { padding-inline-start: 0; }
  ul > li.item-selector-host > .item-selector { inset-inline-start: -2.875rem; }
  .selection-actions .btn, .scope-choice { min-height: 2.75rem; min-width: 2.75rem; }
  .selection-help summary { min-height: 2.75rem; padding-block: .65rem; }
}
</style>
