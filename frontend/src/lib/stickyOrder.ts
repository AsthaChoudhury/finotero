/**
 * Keeps rows where they were after an edit. Pinned ids hold their place even if they no longer match
 * the filter; matching ids that were not pinned go last. With nothing pinned, returns `matching`.
 */
export const keepOrder = (pinned: string[] | null, matching: string[]): string[] => {
  if (!pinned) return matching;
  const held = new Set(pinned);
  return [...pinned, ...matching.filter((id) => !held.has(id))];
};
