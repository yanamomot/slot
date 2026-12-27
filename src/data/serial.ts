/** A queue that runs one task at a time, in the order they came. A failed task is its caller's to handle
 * and does not hold up the next one. */
export const createSerial = () => {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = last.then(task);
    last = run.catch(() => undefined);
    return run;
  };
};
