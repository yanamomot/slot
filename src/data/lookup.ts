/** The item with this id; a missing one is a bug in the data, so it throws. */
export const lookup = <T extends { id: string }>(items: readonly T[], id: string, what: string): T => {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) {
    throw new Error(`No ${what} ${id}`);
  }
  return item;
};
