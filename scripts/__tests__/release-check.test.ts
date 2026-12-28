import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

const SCRIPT = resolve(__dirname, '../release-check.sh');
const PUBLISH = resolve(__dirname, '../publish-update.sh');

// Stand-ins for npm and npx: they record the call. npx answers as the Supabase CLI lists migrations (the
// second one in the cloud only when REMOTE_SECOND is set) and as eas-cli does, notes before the JSON, or
// notes only with NO_JSON. npm and npx mark a call that inherited the database URL: the checks and the
// publishing tools must never see it.
const NPM = '#!/bin/sh\necho "npm $*${RELEASE_DB_URL:+ with the database URL}" >> "$CALLS"\n[ "$*" != "$FAILING" ]\n';
const NPX = `#!/bin/sh
echo "npx $*\${RELEASE_DB_URL:+ with the database URL}" >> "$CALLS"
case "$1 $2" in
  "supabase migration")
    printf '  Local | Remote | Time (UTC)\\n  ---|---|---\\n'
    printf '  20260101000000 | 20260101000000 | x\\n  20260102000000 | %s | x\\n' "$REMOTE_SECOND"
    ;;
  "eas-cli build:list")
    echo "Environment variables loaded"
    printf '[{"id": "build-new", "createdAt": "2026-12-27T10:00:00Z"}]\\n'
    ;;
  "eas-cli fingerprint:compare")
    echo "Environment variables loaded"
    echo
    [ -n "$NO_JSON" ] && { echo "You are not logged in"; exit 0; }
    printf '{\\n"fingerprint1": {"hash": "aaa"},\\n"fingerprint2": {"hash": "%s"}\\n}\\n' "$LOCAL_HASH"
    ;;
  "eslint src")
    exit "\${CYCLE:-0}"
    ;;
esac
`;

const CHECKS = [
  'npm run typecheck',
  'npm run lint',
  'npx eslint src --rule import/no-cycle: [error, {ignoreExternal: true}]',
  'npm test',
];
const MIGRATIONS = 'npx supabase migration list --remote=postgres://test';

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
  mkdirSync(join(repo, 'supabase', 'migrations'), { recursive: true });
  writeFileSync(join(repo, 'supabase', 'migrations', '20260101000000_first.sql'), '');
  writeFileSync(join(repo, 'supabase', 'migrations', '20260102000000_second.sql'), '');
  execFileSync('git', ['add', '.'], { cwd: repo });
  execFileSync(
    'git',
    ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '--quiet', '-m', 'init'],
    {
      cwd: repo,
    },
  );
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const run = (script: string, args: string[], env: Record<string, string> = {}) =>
  spawnSync('bash', [script, ...args], {
    cwd: repo,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${join(root, 'bin')}${delimiter}${process.env.PATH ?? ''}`,
      CALLS: join(root, 'calls'),
      LOCAL_HASH: 'aaa',
      REMOTE_SECOND: '20260102000000',
      RELEASE_DB_URL: 'postgres://test',
      NO_JSON: '',
      ...env,
    },
  });

const check = (args: string[], env: Record<string, string> = {}) => run(SCRIPT, args, env);

const calls = () => readFileSync(join(root, 'calls'), 'utf8').trim().split('\n').filter(Boolean);

describe('release-check.sh', () => {
  it('passes a clean tree with green checks, every migration in the cloud and the fingerprint of the build', () => {
    const result = check(['preview', 'build-1']);

    expect(result.status).toBe(0);
    expect(calls()).toEqual([
      ...CHECKS,
      MIGRATIONS,
      'npx eas-cli fingerprint:compare --build-id build-1 --environment preview --non-interactive --json',
    ]);
  });

  it('compares with the newest finished build of the profile when no id is given, and says which', () => {
    const result = check(['production']);

    expect(result.status).toBe(0);
    expect(calls().slice(-2)).toEqual([
      'npx eas-cli build:list --platform android --build-profile production --status finished --limit 1 --json --non-interactive',
      'npx eas-cli fingerprint:compare --build-id build-new --environment production --non-interactive --json',
    ]);
    expect(result.stderr).toContain('newest finished production build build-new');
  });

  it('refuses a tree with uncommitted files before running anything', () => {
    writeFileSync(join(repo, 'draft.ts'), '');

    const result = check(['preview', 'build-1']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('draft.ts');
    expect(calls()).toEqual([]);
  });

  it('stops at a failing check', () => {
    const result = check(['preview', 'build-1'], { FAILING: 'run lint' });

    expect(result.status).not.toBe(0);
    expect(calls()).toEqual(['npm run typecheck', 'npm run lint']);
  });

  it('stops at an import cycle', () => {
    const result = check(['preview', 'build-1'], { CYCLE: '1' });

    expect(result.status).not.toBe(0);
    expect(calls()).toEqual(CHECKS.slice(0, -1));
  });

  it('refuses an update whose cloud lacks a migration, before the fingerprint', () => {
    const result = check(['production', 'build-1'], { REMOTE_SECOND: '' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('slot-prod lacks these migrations');
    expect(result.stderr).toContain('20260102000000_second.sql');
    expect(calls()).toEqual([...CHECKS, MIGRATIONS]);
  });

  it('asks for the database URL in a terminal only, never from a file, before the long checks', () => {
    const result = check(['preview', 'build-1'], { RELEASE_DB_URL: '' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('session pooler URL of slot-test');
    expect(calls()).toEqual([]);
  });

  it('refuses another fingerprint, though eas-cli exits with 0', () => {
    const result = check(['production', 'build-1'], { LOCAL_HASH: 'bbb' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('differs from build build-1');
  });

  it('reports an EAS answer without JSON as such, not as another fingerprint', () => {
    const result = check(['production', 'build-1'], { NO_JSON: '1' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('gave no JSON');
    expect(result.stderr).toContain('You are not logged in');
    expect(result.stderr).not.toContain('differs');
  });

  it.each([[[]], [['build-1']], [['staging']], [['preview', 'build-1', 'extra']]])(
    'refuses the arguments %j',
    (args) => {
      expect(check(args).status).toBe(1);
      expect(calls()).toEqual([]);
    },
  );
});

describe('publish-update.sh', () => {
  it('publishes to the channel after the check passes, without the database URL', () => {
    const result = run(PUBLISH, ['preview', 'build-1']);

    expect(result.status).toBe(0);
    const [update, sourceMaps] = calls().slice(-2);
    expect(update).toMatch(
      /^npx eas-cli update --channel preview --environment preview --platform android --non-interactive --message \S/,
    );
    expect(update).not.toContain('with the database URL');
    expect(sourceMaps).toBe('npx sentry-expo-upload-sourcemaps dist');
  });

  it('publishes nothing when the check fails', () => {
    const result = run(PUBLISH, ['production', 'build-1'], { LOCAL_HASH: 'bbb' });

    expect(result.status).toBe(1);
    expect(calls().filter((call) => call.startsWith('npx eas-cli update'))).toEqual([]);
  });
});
