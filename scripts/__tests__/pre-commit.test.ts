import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
};

let root: string;
let repo: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pre-commit-'));
  repo = join(root, 'repo');
  mkdirSync(repo);
  mkdirSync(join(root, 'bin'));
  // The typecheck and ESLint stand-ins pass: only the key check is under test.
  for (const name of ['npm', 'npx']) {
    writeFileSync(join(root, 'bin', name), '#!/bin/sh\nexit 0\n');
    chmodSync(join(root, 'bin', name), 0o755);
  }
  execFileSync('git', ['init', '--quiet'], { cwd: repo });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const stage = (name: string, text: string) => {
  writeFileSync(join(repo, name), text);
  execFileSync('git', ['add', '--', name], { cwd: repo });
};

const hook = () =>
  spawnSync('bash', [HOOK], {
    cwd: repo,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${join(root, 'bin')}${delimiter}${process.env.PATH ?? ''}` },
  });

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

  it('stops a key when the diff is set to colour', () => {
    execFileSync('git', ['config', 'color.diff', 'always'], { cwd: repo });
    stage('config.ts', `${KEYS['private key']}\n`);

    expect(hook().status).toBe(1);
  });

  it('lets a database URL with a password placeholder through', () => {
    stage('README.md', `postgres${'://'}postgres:[YOUR-PASSWORD]@db.example.com:5432/postgres\n`);

    expect(hook().status).toBe(0);
  });
});
