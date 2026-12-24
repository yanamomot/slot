/** What to write after a change of a list: the rows added or changed, and the ids gone. The data is
 * immutable, so an unchanged row keeps its object and a changed one is a new object. */
export const diffById = <T extends { id: string }>(
  before: readonly T[],
  after: readonly T[],
): { upserts: T[]; removedIds: string[] } => {
  const old = new Map(before.map((item) => [item.id, item]));
  const kept = new Set(after.map(({ id }) => id));
  return {
    upserts: after.filter((item) => old.get(item.id) !== item),
    removedIds: before.filter(({ id }) => !kept.has(id)).map(({ id }) => id),
  };
};
