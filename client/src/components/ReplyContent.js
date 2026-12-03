import { defineComponent, h } from 'vue'

export default defineComponent({
  name: 'ReplyContent',
  props: { doc: { type: Object, required: true } },
  setup(props, { slots }) {
    function render(node) {
      if (typeof node === 'string') return node
      const attrs = { ...node.attrs }
      if (node.blockId) attrs['data-block-id'] = node.blockId
      if (node.itemId) attrs['data-item-id'] = node.itemId
      if (node.groupId) attrs['data-group-id'] = node.groupId
      const children = node.children.map(render)
      const content = h(node.tag, attrs, children)
      const anchorId = node.itemId ?? node.blockId
      if (!anchorId || !slots.after) return content
      if (!node.itemId && props.doc.blocks.get(node.blockId)?.itemId) return content
      const after = slots.after({ anchorId })
      if (!after?.length) return content
      if (node.tag === 'tr') {
        const colspan = props.doc.items.get(anchorId).cells.length
        return [content, h('tr', [h('td', { colspan }, after)])]
      }
      if (node.tag === 'li') return h('li', attrs, [...children, ...after])
      if (node.tag === 'td' || node.tag === 'th') return h(node.tag, attrs, [...children, ...after])
      return [content, ...after]
    }
    return () => h('div', { class: 'reply-content', 'data-source-id': props.doc.sourceId }, props.doc.nodes.map(render))
  },
})
