/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// A count and its word keep a no-break space between them (format/plural.ts, `counted`), so a wrapped
// line never leaves the number alone at large font. A screen that writes a number, a plain space and
// pluralUk of that same number has built the count by hand.

const SRC = join(__dirname, '../..');

const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : filesIn(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });

const HAND_MADE = [
  // JSX: {n} {pluralUk(n, …)} or {n}{' '}{pluralUk(n, …)}
  /\{([^{}]+?)\}\s*(?:\{' '\})?\s*\{pluralUk\(\1,/g,
  // A template literal: `${n} ${pluralUk(n, …)}`
  /\$\{([^{}]+?)\} \$\{pluralUk\(\1,/g,
];

describe('counts on the screens', () => {
  it('are never a number, a plain space and its plural word', () => {
    const found = filesIn(SRC).flatMap((path) => {
      const text = readFileSync(path, 'utf8');
      return HAND_MADE.flatMap((pattern) => [...text.matchAll(pattern)]).map(
        (match) => `${relative(SRC, path)}: ${match[0]}`,
      );
    });
    expect(found).toEqual([]);
  });
});
