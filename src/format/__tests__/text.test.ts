import { describe, expect, it } from '@jest/globals';

import { capitalize, joinWithDots, lowerFirst, normalizeName, shortNameOf, spokenText, surnameOf } from '../text';

describe('spokenText', () => {
  it('drops the marks drawn only for the eye and keeps the words', () => {
    expect(spokenText('+ Години')).toBe('Години');
    expect(spokenText('Перенести ›')).toBe('Перенести');
    expect(spokenText('✓ Уже є в записах')).toBe('Уже є в записах');
    expect(spokenText('⚠ На цей час уже є записи:')).toBe('На цей час уже є записи:');
    expect(spokenText('Гастроскопія + біопсія')).toBe('Гастроскопія + біопсія');
  });
});

describe('joinWithDots', () => {
  it('keeps the dot on the line of the part before it', () => {
    expect(joinWithDots('Гастроскопія', '30 хв')).toBe('Гастроскопія\u00A0· 30 хв');
    expect(joinWithDots('Уже минули сьогодні', 3)).toBe('Уже минули сьогодні\u00A0· 3');
  });
});

describe('lowerFirst', () => {
  it('lowers a name for the middle of a sentence and keeps abbreviations', () => {
    expect(lowerFirst('Гастроскопія')).toBe('гастроскопія');
    expect(lowerFirst('УЗІ черевної порожнини')).toBe('УЗІ черевної порожнини');
    expect(lowerFirst('Гастро + колоно')).toBe('гастро + колоно');
    expect(lowerFirst('')).toBe('');
  });
});

describe('surnameOf and shortNameOf', () => {
  it('names a person in a toast by the surname and in a subtitle without the patronymic', () => {
    expect(surnameOf(' Бондар Оксана Іванівна ')).toBe('Бондар');
    expect(surnameOf('Коваль')).toBe('Коваль');
    expect(shortNameOf('Бондар Оксана Іванівна')).toBe('Бондар Оксана');
    expect(shortNameOf('Коваль Ірина')).toBe('Коваль Ірина');
  });
});

describe('capitalize', () => {
  it('raises the first letter only', () => {
    expect(capitalize('узд і гастро')).toBe('Узд і гастро');
    expect(capitalize('')).toBe('');
  });
});

describe('normalizeName', () => {
  it('reads one name whatever its case, apostrophe or spaces', () => {
    expect(normalizeName(" Мар'яненко  ОЛЕНА ")).toBe(normalizeName('Мар’яненко Олена'));
  });
});
