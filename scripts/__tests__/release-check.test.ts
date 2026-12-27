import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

const SCRIPT = resolve(__dirname, '../release-check.sh');

// Stand-ins for npm and npx: they record the call, and npx answers as eas-cli does, notes before the JSON.
const NPM = '#!/bin/sh\necho "npm $*" >> "$CALLS"\n[ "$*" != "$FAILING" ]\n';
const NPX = `#!/bin/sh
echo "npx $*" >> "$CALLS"
echo "Environment variables loaded"
echo
printf '{\\n"fingerprint1": {"hash": "aaa"},\\n"fingerprint2": {"hash": "%s"}\\n}\\n' "$LOCAL_HASH"
`;

let root: string;
let repo: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'release-check-'));
  repo = join(root, 'repo');
  mkdirSync(repo);
  mkdirSync(join(root, 'bin'));
  for (const [name, body] of [
    ['npm', NPM],
    ['npx', NPX],
  ] as const) {
    writeFileSync(join(root, 'bin', name), body);
    chmodSync(join(root, 'bin', name), 0o755);
  }
  writeFileSync(join(root, 'calls'), '');
  execFileSync('git', ['init', '--quiet'], { cwd: repo });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const check = (args: string[], env: Record<string, string> = {}) =>
  spawnSync('bash', [SCRIPT, ...args], {
    cwd: repo,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${join(root, 'bin')}${delimiter}${process.env.PATH ?? ''}`,
      CALLS: join(root, 'calls'),
      LOCAL_HASH: 'aaa',
      ...env,
    },
  });

const calls = () => readFileSync(join(root, 'calls'), 'utf8').trim().split('\n').filter(Boolean);

describe('release-check.sh', () => {
  it('passes a clean tree with green checks and the fingerprint of the build', () => {
    const result = check(['build-1', 'preview']);

    expect(result.status).toBe(0);
    expect(calls()).toEqual([
      'npm run typecheck',
      'npm run lint',
      'npm test',
      'npx eas-cli fingerprint:compare --build-id build-1 --environment preview --non-interactive --json',
    ]);
  });

  it('refuses a tree with uncommitted files before running anything', () => {
    writeFileSync(join(repo, 'draft.ts'), '');

    const result = check(['build-1', 'preview']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('draft.ts');
    expect(calls()).toEqual([]);
  });

  it('stops at a failing check', () => {
    const result = check(['build-1', 'preview'], { FAILING: 'run lint' });

    expect(result.status).not.toBe(0);
    expect(calls()).toEqual(['npm run typecheck', 'npm run lint']);
  });

  it('refuses another fingerprint, though eas-cli exits with 0', () => {
    const result = check(['build-1', 'production'], { LOCAL_HASH: 'bbb' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('differs from build build-1');
  });

  it.each([[[]], [['build-1']], [['build-1', 'staging']]])('refuses the arguments %j', (args) => {
    expect(check(args).status).toBe(1);
    expect(calls()).toEqual([]);
  });
});
