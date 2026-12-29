import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

const HOOK = resolve(__dirname, '../../.githooks/pre-commit');

// The fake keys are put together from parts, so this file does not match the hook itself.
const KEYS = {
  'Supabase secret key': `sb${'_secret_'}${'x'.repeat(30)}`,
  'Supabase access token': `sb${'p_'}${'0123456789abcdef'.repeat(2)}`,
  'Sentry org token': `sntry${'s_'}abc123`,
  'Sentry user token': `sntry${'u_'}abc123`,
  'private key': `-----BEGIN RSA PRIVATE ${'KEY'}-----`,
  'database URL with a password': `postgres${'://'}postgres:fake-pass@db.example.com:5432/postgres`,
  'postgresql URL with a password': `postgresql${'://'}postgres:fake-pass@db.example.com:5432/postgres`,
  JWT: `eyJhb${'GciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'}`,
};

let root: string;
let repo: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pre-commit-'));
  repo = join(root, 'repo');
  mkdirSync(repo);
  mkdirSync(join(root, 'bin'));
  // The typecheck and ESLint stand-ins pass; npx writes the files it was given, one per line.
  writeFileSync(join(root, 'bin', 'npm'), '#!/bin/sh\nexit 0\n');
  writeFileSync(join(root, 'bin', 'npx'), '#!/bin/sh\nfor arg in "$@"; do echo "$arg"; done > "$LINTED"\n');
  for (const name of ['npm', 'npx']) chmodSync(join(root, 'bin', name), 0o755);
  execFileSync('git', ['init', '--quiet'], { cwd: repo });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const stage = (name: string, text: string | Buffer) => {
  writeFileSync(join(repo, name), text);
  execFileSync('git', ['--literal-pathspecs', 'add', '--', name], { cwd: repo });
};

const hook = (env: Record<string, string> = {}) =>
  spawnSync('bash', [HOOK], {
    cwd: repo,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${join(root, 'bin')}${delimiter}${process.env.PATH ?? ''}`,
      LINTED: join(root, 'linted'),
      ...env,
    },
  });

const linted = () => readFileSync(join(root, 'linted'), 'utf8').trim().split('\n');

describe('pre-commit key check', () => {
  it('lets a file without keys through', () => {
    stage('plain.ts', 'export const answer = 42;\n');

    expect(hook().status).toBe(0);
  });

  it.each(Object.entries(KEYS))('stops a %s and names the file without printing the key', (_kind, key) => {
    stage('config.ts', `const value = '${key}';\n`);

    const result = hook();

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('config.ts');
    expect(result.stderr).not.toContain(key);
    expect(result.stdout).not.toContain(key);
  });

  it('stops a key at the top of a large file', () => {
    stage('big.ts', `const value = '${KEYS['Supabase secret key']}';\n${'// filler line\n'.repeat(4000)}`);

    expect(hook().status).toBe(1);
  });

  it('stops a key in a file with a Cyrillic name', () => {
    stage('ключі.txt', `${KEYS['Sentry user token']}\n`);

    const result = hook();

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('ключі.txt');
  });

  // `[id].tsx` is how the app's routes are named; `:a.ts` would be read as pathspec magic without
  // --literal-pathspecs and scan nothing.
  it.each(['[id].tsx', ':a.ts'])('stops a key in a file named %s', (name) => {
    stage(name, `${KEYS['Supabase secret key']}\n`);

    expect(hook().status).toBe(1);
  });

  it('stops a key when the diff is set to colour', () => {
    execFileSync('git', ['config', 'color.diff', 'always'], { cwd: repo });
    stage('config.ts', `${KEYS['private key']}\n`);

    expect(hook().status).toBe(1);
  });

  it('stops a key when an external diff is set', () => {
    stage('config.ts', `${KEYS['Sentry org token']}\n`);

    expect(hook({ GIT_EXTERNAL_DIFF: 'true' }).status).toBe(1);
  });

  it('stops a key in a file git takes for binary', () => {
    stage('blob.bin', `\u0000\u0001${KEYS['Supabase secret key']}\n`);

    expect(hook().status).toBe(1);
  });

  it('stops a key on a line with bytes that are not UTF-8', () => {
    stage('legacy.txt', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(` ${KEYS['Sentry user token']}\n`)]));

    // Under a UTF-8 locale grep would skip the line; the hook reads it in the C locale whatever is set.
    expect(hook({ LC_ALL: 'C.UTF-8' }).status).toBe(1);
  });

  it.each(['[YOUR-PASSWORD]', '<password>'])('lets a database URL with the placeholder %s through', (placeholder) => {
    stage('README.md', `postgres${'://'}postgres:${placeholder}@db.example.com:5432/postgres\n`);

    expect(hook().status).toBe(0);
  });

  it('gives ESLint every staged script, a Cyrillic or spaced name too, when the last file is not a script', () => {
    stage('нова дата.ts', 'export const day = 1;\n');
    stage('plain.ts', 'export const answer = 42;\n');
    // Git lists names in byte order: this one comes after the Cyrillic script, so the list ends on it.
    stage('я нотатки.md', 'notes\n');

    expect(hook().status).toBe(0);
    expect(linted()).toEqual(['eslint', '--max-warnings', '0', 'plain.ts', 'нова дата.ts']);
  });
});
