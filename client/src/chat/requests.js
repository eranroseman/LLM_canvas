export function activeEvidence(doc, dismissedIds, groupId) {
  return doc.evidence.filter(entry => {
    const owner = doc.items.get(entry.itemId) ?? doc.blocks.get(entry.blockId)
    if (groupId && owner.groupId !== groupId) return false
    let item = doc.items.get(entry.itemId)
    while (item) {
      if (dismissedIds.has(item.itemId)) return false
      item = doc.items.get(item.parentId)
    }
    return true
  })
}

export async function postChat(payload) {
  const response = await fetch('http://localhost:5001/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error('The chat request failed (' + response.status + ').')
  const { message } = await response.json()
  if (typeof message !== 'string' || !message.trim()) throw new Error('The response was empty.')
  return message
}
