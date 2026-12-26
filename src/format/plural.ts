import { groupDigits } from './text';

/** Ukrainian plural: forms for 1 (запис), 2–4 (записи) and 5+ (записів); 11–14 take the third. */
export const pluralUk = (count: number, forms: readonly [one: string, few: string, many: string]): string => {
  const lastTwo = Math.abs(count) % 100;
  const last = lastTwo % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return forms[2];
  if (last === 1) return forms[0];
  if (last >= 2 && last <= 4) return forms[1];
  return forms[2];
};

/** "9 записів", "1 запис" */
export const countAppointments = (count: number): string =>
  `${count} ${pluralUk(count, ['запис', 'записи', 'записів'])}`;

const PEOPLE_COLLECTIVE: Readonly<Record<number, string>> = { 2: 'двоє', 3: 'троє', 4: 'четверо' };

/** "двоє", as in "Лисенко · двоє на номер"; from five on, "5 людей". */
export const countPeople = (count: number): string =>
  PEOPLE_COLLECTIVE[count] ?? `${count} ${pluralUk(count, ['людина', 'людини', 'людей'])}`;

/** "2 процедури", "1 процедура" */
export const countProcedures = (count: number): string =>
  `${count} ${pluralUk(count, ['процедура', 'процедури', 'процедур'])}`;

/** "2 доповнення", "5 доповнень", as in a procedure's row in settings (9.1). */
export const countAddons = (count: number): string =>
  `${count} ${pluralUk(count, ['доповнення', 'доповнення', 'доповнень'])}`;

/** "2 пацієнти", as in "Знайдено 2 пацієнти" (8.1). */
export const countPatients = (count: number): string =>
  `${count} ${pluralUk(count, ['пацієнта', 'пацієнти', 'пацієнтів'])}`;

/** "3 зміни", "1 зміна", as in "Чекає інтернету · 3 зміни" (13.5). */
export const countChanges = (count: number): string => `${count} ${pluralUk(count, ['зміна', 'зміни', 'змін'])}`;

/** "3 100 записів", "21 запису", as in "Завантажено 1 240 з 3 100 записів" (13.4). */
export const countRecordsOf = (count: number): string =>
  `${groupDigits(count)} ${pluralUk(count, ['запису', 'записів', 'записів'])}`;
