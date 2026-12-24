/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// The app carries only the publishable key; the service role key, which passes RLS, never reaches it
// (docs: stack, security). Everything bundled into the app is searched: the code and the app config.

const ROOT = join(__dirname, '../../../..');
const SELF = relative(ROOT, __filename);
// Written in parts, so this file does not find itself.
const FORBIDDEN = [['service', 'role'].join('_'), ['sb', 'secret'].join('_'), ['SERVICE', 'ROLE'].join('_')];

const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });

describe('the app', () => {
  it('holds no service role key nor any mention of it', () => {
    const files = [...filesIn(join(ROOT, 'src')), join(ROOT, 'app.json'), join(ROOT, 'app.config.ts')].filter(
      (path) => relative(ROOT, path) !== SELF,
    );
    const found = files.flatMap((path) => {
      const text = readFileSync(path, 'utf8');
      return FORBIDDEN.filter((word) => text.includes(word)).map((word) => `${relative(ROOT, path)}: ${word}`);
    });
    expect(found).toEqual([]);
  });
});
