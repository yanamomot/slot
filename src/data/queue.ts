/** The rows in the outbox, and those of them the cloud refused. */
export type QueuedCount = { pending: number; refused: number };

/** The changes the cloud has still to take. A refused one is not among them: waiting does not send it,
 * so it holds back neither a sign-out nor an update; it needs the report to Yana. */
export const waitingOf = ({ pending, refused }: QueuedCount): number => pending - refused;
