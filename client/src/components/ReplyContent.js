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
    const actions = ref(null)
    const overflowing = ref(new Set())
    const tables = new Map()
    const tableObserver = new ResizeObserver(entries => {
      for (const { target } of entries) {
        const id = target.dataset.tableId
        if (target.scrollWidth > target.clientWidth + 1) overflowing.value.add(id)
        else overflowing.value.delete(id)
      }
    })
    function tableRef(id, element) {
      const previous = tables.get(id)
      if (previous === element) return
      if (previous) tableObserver.unobserve(previous)
      if (element) { tables.set(id, element); tableObserver.observe(element) }
      else tables.delete(id)
    }
    function pendingCue(id) {
      const exchanges = conversation.exchanges.filter(exchange => exchange.anchorId === id)
      if (!exchanges.length) return null
      const pending = exchanges.some(exchange => exchange.turns.some(turn => turn.status === 'pending'))
      // Reserve the cue's space after delivery so the source text does not reflow.
      return h('span', { class: 'source-pending spinner-border spinner-border-sm ms-2',
        style: { visibility: pending ? 'visible' : 'hidden' }, role: 'img',
        'aria-label': pending ? 'Follow-up pending' : undefined, 'aria-hidden': pending ? undefined : 'true' })
    }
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
    onBeforeUnmount(() => { document.removeEventListener('selectionchange', capture); tableObserver.disconnect() })
    // Place full-width panels at the first row boundary free of spanning source cells.
    function bodyChildren(rows) {
      const children = []
      const pending = []
      for (const row of rows) {
        const rendered = render(row)
        if (Array.isArray(rendered)) {
          children.push(rendered[0])
          pending.push(...rendered.slice(1))
        } else children.push(rendered)
        if (row.tag === 'tr' && !row.crossesBoundary) children.push(...pending.splice(0))
      }
      return children
    }
    function itemTitle(item) {
      return item.text || item.cells?.find(cell => /paper|title/i.test(cell.label))?.value || item.cells?.[0]?.value || ''
    }
    function mutedContent(node) {
      return typeof node === 'string' ? node : h(node.tag, node.attrs, node.children.map(mutedContent))
    }
    function itemSelector(item, selected) {
      const label = item.kind === 'row' ? 'Select row' : 'Select item'
      const title = itemTitle(item).trim().replace(/\s+/g, ' ').slice(0, 96)
      return h('button', {
        type: 'button', class: 'item-selector', 'data-selection-controls': '',
        title: label, 'aria-label': title ? `${label} ${title}` : label, 'aria-pressed': selected,
        onClick(event) {
          event.preventDefault()
          conversation.clearSelection()
          if (selected) return
          conversation.selection = { kind: item.kind, itemId: item.itemId }
          actions.value?.focusPanel(event.currentTarget)
        },
      })
    }
    function render(node, rowSelector = null) {
      if (typeof node === 'string') return node
      const attrs = { ...node.attrs }
      const item = props.doc.items.get(node.itemId)
      if (node.blockId) attrs['data-block-id'] = node.blockId
      if (node.itemId) attrs['data-item-id'] = node.itemId
      if (node.groupId) attrs['data-group-id'] = node.groupId
      if (item && conversation.dismissedIds.has(item.itemId)) {
        const status = h('div', { class: 'dismissed-status' }, [
          h('span', 'Excluded from follow-ups in this conversation'), h('button', {
            type: 'button', class: 'btn btn-sm btn-link',
            onMousedown: event => event.preventDefault(),
            onClick: () => conversation.setDismissed(node.itemId, false),
          }, 'Undo'),
        ])
        attrs['data-selection-controls'] = ''
        attrs.class = 'dismissed-item'
        if (node.tag === 'li') return h('li', attrs, [...node.children.map(mutedContent), status])
        const cells = node.children.filter(child => ['td', 'th'].includes(child.tag))
        return h('tr', attrs, cells.map((cell, i) => h(cell.tag, cell.attrs,
          [...cell.children.map(mutedContent), ...(i === 0 ? [status] : [])])))
      }
      const selected = Boolean(item && conversation.selection?.itemId === item.itemId)
      const selector = item ? itemSelector(item, selected) : null
      const anchorId = node.itemId ?? node.blockId
      const cue = anchorId ? pendingCue(anchorId) : null
      const firstCell = node.tag === 'tr' && node.children.find(child => ['td', 'th'].includes(child.tag))
      const hasSelector = Boolean(rowSelector || (node.tag === 'li' && selector))
      const children = node.tag === 'tbody' ? bodyChildren(node.children)
        : node.children.map(child => render(child, child === firstCell && selector ? [selector, cue].filter(Boolean) : null))
      if (node.tag === 'li' && selector) children.unshift(selector)
      if (rowSelector) children.push(...rowSelector)
      if (selected || hasSelector) {
        attrs.class = [attrs.class, { 'selected-item': selected, 'item-selector-host': hasSelector }]
      }
      if (node.blockId) {
        children.push(h('button', {
          type: 'button', class: 'select-block', 'aria-label': 'Select text',
          onClick(event) {
            event.currentTarget.closest('[data-block-id]').scrollIntoView({block: 'nearest', behavior: 'instant'})
            conversation.pendingExpansion = null
            conversation.selection = null
            conversation.keyboardBlock = node.blockId
          },
        }))
      }
      if (cue && node.tag !== 'tr') children.push(cue)
      const content = h(node.tag, attrs, children)
      if (node.tag === 'table') return h('div', { class: 'table-region' }, [
        overflowing.value.has(node.groupId) && h('p', { class: 'table-hint' }, 'Scroll sideways to read all columns.'),
        h('div', { class: 'table-scroll', role: 'region', 'aria-label': 'Scrollable reply table',
          'data-table-id': node.groupId, tabindex: overflowing.value.has(node.groupId) ? 0 : undefined,
          ref: element => tableRef(node.groupId, element) }, [content]),
      ])
      if (!anchorId) return content
      if (!node.itemId && props.doc.blocks.get(node.blockId)?.itemId) return content
      const after = [
        ...(slots.after?.({ anchorId }) ?? []),
        ...conversation.exchanges.filter(exchange => exchange.anchorId === anchorId)
          .map(exchange => h(ExchangePanel, { key: exchange.id, exchange })),
      ]
      if (!after?.length) return content
      if (node.tag === 'tr') {
        const colspan = node.tableWidth
        return [content, h('tr', [h('td', { colspan }, after)])]
      }
      if (node.tag === 'li') return h('li', attrs, [...children, ...after])
      if (node.tag === 'td' || node.tag === 'th') return h(node.tag, attrs, [...children, ...after])
      return [content, ...after]
    }
    return () => h('div', { ref: source, class: 'reply-content', 'data-source-id': props.doc.sourceId }, [
      ...props.doc.nodes.map(node => render(node)),
      h(SelectionActions, {
        ref: actions,
        doc: props.doc,
        source: source.value,
      }),
    ])
  },
})
