import Storage from 'expo-sqlite/kv-store';

import { ERROR_LOG_LIMIT } from '@/config';

// The log of handled failures kept on the phone (docs: code, reliability): Sentry needs internet and
// Yana's account, the report she is sent carries this. No patient data: a step, a code or a field name.

const KEY = 'error-log';

const isLines = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((line) => typeof line === 'string');

/** The last events, oldest first; empty when there are none or they cannot be read. */
export const readErrorLog = (): string[] => {
  try {
    const value: unknown = JSON.parse(Storage.getItemSync(KEY) ?? '[]');
    return isLines(value) ? value : [];
  } catch (error) {
    console.error('Could not read the error log', error);
    return [];
  }
};

/** Adds an event. A phone that cannot write (a full disk) only loses the line: reporting never throws. */
export const logEvent = (event: string): void => {
  try {
    const lines = [...readErrorLog(), `${new Date().toISOString()} ${event}`];
    Storage.setItemSync(KEY, JSON.stringify(lines.slice(-ERROR_LOG_LIMIT)));
  } catch (error) {
    console.error('Could not write the error log', error);
  }
};
