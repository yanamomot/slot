/** The item with this id; a missing one is a bug in the data, so it throws. */
export const lookup = <T extends { id: string }>(items: readonly T[], id: string, what: string): T => {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) {
    throw new Error(`No ${what} ${id}`);
  }
  return item;
};

/** The items by id, for a list that looks up many of them at once. */
export const byId = <T extends { id: string }>(items: readonly T[]): ReadonlyMap<string, T> =>
  new Map(items.map((item) => [item.id, item]));

/** The item with this id from `byId`; a missing one is a bug in the data, so it throws. */
export const lookupIn = <T>(items: ReadonlyMap<string, T>, id: string, what: string): T => {
  const item = items.get(id);
  if (item === undefined) {
    throw new Error(`No ${what} ${id}`);
  }
  return item;
};
