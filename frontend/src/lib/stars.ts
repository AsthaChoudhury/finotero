/** Starred rows first, in the user's order. The rest keep the order they came in. */
export function starredFirst<T>(rows: T[], stars: string[], companyId: (row: T) => string): T[] {
  if (!stars.length) return rows;
  const rank = new Map(stars.map((id, i) => [id, i]));
  const at = (row: T) => rank.get(companyId(row)) ?? stars.length;
  return [...rows].sort((a, b) => at(a) - at(b));
}

/**
 * The new order after dropping one customer beside another. Dropping next to an unstarred customer
 * stars both, so the order on screen is the order kept. Returns the same list if nothing changed.
 */
export function placeStar(stars: string[], dragId: string, targetId: string, after: boolean): string[] {
  if (dragId === targetId) return stars;
  const next = stars.filter((id) => id !== dragId);
  if (!next.includes(targetId)) next.push(targetId);
  next.splice(next.indexOf(targetId) + (after ? 1 : 0), 0, dragId);
  return next.length === stars.length && next.every((id, i) => id === stars[i]) ? stars : next;
}

/** Moves a star one place. `shown` is what is on screen, so a star that is not there is stepped over. */
export function moveStar(stars: string[], id: string, by: -1 | 1, shown: string[]): string[] {
  const neighbour = shown[shown.indexOf(id) + by];
  if (!shown.includes(id) || !neighbour) return stars;
  return placeStar(stars, id, neighbour, by === 1);
}
