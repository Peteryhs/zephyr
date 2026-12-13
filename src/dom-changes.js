// Check just the inserted/removed subtrees. A streaming text node or an
// unrelated control should never cause a document-wide query or layout read.
export function changedSubtree(record, selector) {
  for (const nodes of [record.addedNodes, record.removedNodes]) {
    for (const node of nodes) {
      if (node.nodeType !== 1) continue
      if (node.matches(selector) || (node.firstElementChild && node.querySelector(selector))) return true
    }
  }
  return false
}
