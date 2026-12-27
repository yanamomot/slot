/** For readings that can overlap: each one resolves to its value only while no later one has been
 * started, else to null, so an older answer never replaces a newer one. */
export const latestOnly = () => {
  let newest = 0;
  return async <T>(reading: Promise<T>): Promise<T | null> => {
    newest += 1;
    const own = newest;
    const value = await reading;
    return own === newest ? value : null;
  };
};
