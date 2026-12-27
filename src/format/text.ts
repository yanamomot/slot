/** A no-break space: keeps a number with its unit, a preposition with its word, and so on. */
export const NBSP = '\u00A0';

// A no-break space before the dot keeps "·" on the line of the part it follows, so a wrapped
// line never ends with a hanging dot ("Гастро + колоно ·" / "60 хв").
const DOT = `${NBSP}· `;

/** "Сьогодні · 9 записів": the parts of one line, joined by a middle dot. */
export const joinWithDots = (...parts: readonly (string | number)[]): string => parts.join(DOT);

/** "гастроскопія" from "Гастроскопія" for the middle of a sentence; an abbreviation ("УЗІ нирок") stays. */
export const lowerFirst = (text: string): string => {
  const [first = '', second = ''] = text;
  return second !== '' && second === second.toLowerCase() && second !== second.toUpperCase()
    ? first.toLowerCase() + text.slice(1)
    : text;
};

/** A label without the marks that are drawn only for the eye ("+ Години", "Перенести ›", "✓ щойно
 * додано"): TalkBack reads them out as symbols. */
export const spokenText = (label: string): string => label.replace(/^[+✓⚠]\s+|\s*[›▾]$/g, '');

/** The digits of a text, whatever stands between them. */
export const onlyDigits = (text: string): string => text.replace(/\D/g, '');

/** "Бондар" of "Бондар Оксана Іванівна": how a short message names a person (5.5, 6.2, 4.2). */
export const surnameOf = (name: string): string => name.trim().split(' ')[0] ?? '';

/** "Бондар Оксана" of "Бондар Оксана Іванівна": a name short enough for a subtitle (5.2). */
export const shortNameOf = (name: string): string => name.trim().split(' ').slice(0, 2).join(' ');

/** "3 100": digits grouped by three, never split across lines. */
export const groupDigits = (value: number): string => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);

/** The text with its first letter big, for one that starts a sentence. */
export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const APOSTROPHES = /[’ʼ'`]/g;

/** A name as it is compared: whatever its case, apostrophe or extra spaces. */
export const normalizeName = (name: string): string =>
  name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('uk').replace(APOSTROPHES, '’');
