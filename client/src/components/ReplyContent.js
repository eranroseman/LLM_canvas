import { defineComponent, h, inject, onMounted, onBeforeUnmount, ref } from 'vue'

import ExchangePanel from './ExchangePanel.vue'
import SelectionActions from './SelectionActions.vue'
import { captureRange } from '../chat/selection.js'

export default defineComponent({
  name: 'ReplyContent',
  props: { doc: { type: Object, required: true } },
  setup(props, { slots }) {
    const conversation = inject('conversation')
    const source = ref(null)
    function capture() {
      const selection = window.getSelection()
      if (!selection?.rangeCount || selection.isCollapsed) return
      const range = selection.getRangeAt(0)
      const start = range.startContainer.parentElement
      if (source.value?.contains(start?.closest('[data-selection-controls]')) || start?.closest('[data-source-id]') !== source.value) return
      const captured = captureRange(range, props.doc)
      conversation.selection = captured?.kind === 'phrase' ? captured : null
      conversation.pendingExpansion = captured?.itemId
        ? { anchor: captured, quote: selection.toString(), range: range.cloneRange() }
        : null
      conversation.keyboardBlock = null
    }
    onMounted(() => document.addEventListener('selectionchange', capture))
    onBeforeUnmount(() => document.removeEventListener('selectionchange', capture))
    function render(node) {
      if (typeof node === 'string') return node
      const attrs = { ...node.attrs }
      if (node.blockId) attrs['data-block-id'] = node.blockId
      if (node.itemId) attrs['data-item-id'] = node.itemId
      if (node.groupId) attrs['data-group-id'] = node.groupId
      const children = node.children.map(render)
      if (node.itemId && conversation.selection?.itemId === node.itemId) {
        attrs.class = 'selected-item'
      }
      if (node.blockId) {
        children.push(h('button', {
          type: 'button', class: 'select-block', 'aria-label': 'Select text',
          onClick() {
            conversation.pendingExpansion = null
            conversation.selection = null
            conversation.keyboardBlock = node.blockId
          },
        }))
      }
      const content = h(node.tag, attrs, children)
      const anchorId = node.itemId ?? node.blockId
      if (!anchorId) return content
      if (!node.itemId && props.doc.blocks.get(node.blockId)?.itemId) return content
      const after = [
        ...(slots.after?.({ anchorId }) ?? []),
        ...conversation.exchanges.filter(exchange => exchange.anchorId === anchorId)
          .map(exchange => h(ExchangePanel, { key: exchange.id, exchange })),
      ]
      if (!after?.length) return content
      if (node.tag === 'tr') {
        const colspan = props.doc.items.get(anchorId).cells.length
        return [content, h('tr', [h('td', { colspan }, after)])]
      }
      if (node.tag === 'li') return h('li', attrs, [...children, ...after])
      if (node.tag === 'td' || node.tag === 'th') return h(node.tag, attrs, [...children, ...after])
      return [content, ...after]
    }
    return () => h('div', { ref: source, class: 'reply-content', 'data-source-id': props.doc.sourceId }, [
      ...props.doc.nodes.map(render),
      h(SelectionActions, {
        doc: props.doc,
        source: source.value,
      }),
    ])
  },
})
