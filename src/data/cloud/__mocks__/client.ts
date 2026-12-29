// The cloud of a screen test: a test takes it with `jest.mock('@/data/cloud/client')`. Every call fails.
import type { CloudCounter, CloudReader } from '../pull';
import type { CloudWriter } from '../push';

const noCloud = () => Promise.reject(new Error('No cloud in a screen test'));

export const sendToCloud: CloudWriter = noCloud;
export const readFromCloud: CloudReader = noCloud;
export const countInCloud: CloudCounter = noCloud;
