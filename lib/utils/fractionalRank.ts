const RANK_STEP = 1000;

/**
 * Computes a numeric rank between two neighboring items, or at the head/tail
 * of an ordered column or backlog list.
 */
export function computeNewRank(
  beforeRank?: number | null,
  afterRank?: number | null,
): number {
  const hasBefore = typeof beforeRank === 'number' && Number.isFinite(beforeRank);
  const hasAfter = typeof afterRank === 'number' && Number.isFinite(afterRank);

  if (hasBefore && hasAfter) {
    if (beforeRank === afterRank) {
      return beforeRank + 0.5;
    }
    return (beforeRank + afterRank) / 2;
  }
  if (hasBefore) {
    return beforeRank + RANK_STEP;
  }
  if (hasAfter) {
    return afterRank - RANK_STEP;
  }
  return RANK_STEP;
}

/**
 * Resolves the (beforeIssueId, afterIssueId) neighbor pair for a drag-and-drop
 * move inside an ordered list, accounting for upward vs. downward drag direction.
 */
export function getDragNeighborIds<T extends { id: string }>(
  orderedItems: readonly T[],
  draggedId: string,
  overIssueId: string,
): { beforeIssueId: string | null; afterIssueId: string | null } {
  const dragIdx = orderedItems.findIndex((item) => item.id === draggedId);
  const overIdx = orderedItems.findIndex((item) => item.id === overIssueId);

  if (overIdx === -1) {
    const tail = orderedItems[orderedItems.length - 1];
    return {
      beforeIssueId: tail && tail.id !== draggedId ? tail.id : null,
      afterIssueId: null,
    };
  }

  if (dragIdx !== -1 && dragIdx < overIdx) {
    return {
      beforeIssueId: overIssueId,
      afterIssueId: orderedItems[overIdx + 1]?.id ?? null,
    };
  }

  let beforeId = overIdx > 0 ? orderedItems[overIdx - 1]!.id : null;
  if (beforeId === draggedId) {
    beforeId = overIdx > 1 ? orderedItems[overIdx - 2]!.id : null;
  }
  return {
    beforeIssueId: beforeId,
    afterIssueId: overIssueId,
  };
}
