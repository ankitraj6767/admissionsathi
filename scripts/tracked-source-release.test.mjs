import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const coverageRoutes = [
    'src/app/admin/catalogue-quality/coverage/page.tsx',
    'src/app/admin/programmes/coverage/page.tsx',
    'src/app/admin/programmes/coverage/nmc-pg/page.tsx',
    'src/app/admin/catalogue-quality/evidence-requests/page.tsx',
];

test('admin coverage routes exist and cannot silently disappear from a Git release', () => {
    for (const path of coverageRoutes) assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), `Missing source route: ${path}`);
    const inGit = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root, encoding: 'utf8' });
    // A source archive without Git metadata still validates file existence.
    if (inGit.status !== 0 || inGit.stdout.trim() !== 'true') return;
    const tracked = spawnSync('git', ['ls-files', '--error-unmatch', '--', ...coverageRoutes], { cwd: root, encoding: 'utf8' });
    assert.equal(tracked.status, 0, tracked.stderr || 'Admin coverage route is not tracked');
    const ignored = spawnSync('git', ['ls-files', '--others', '--ignored', '--exclude-standard', '--', 'src/app'], { cwd: root, encoding: 'utf8' });
    assert.equal(ignored.status, 0, ignored.stderr);
    const routeFiles = ignored.stdout.split(/\r?\n/).filter(path => /(?:^|\/)(?:page|route|layout|loading|error|not-found)\.(?:tsx?|jsx?)$/.test(path));
    assert.deepEqual(routeFiles, [], `Ignored application source files would be missing after deployment: ${routeFiles.join(', ')}`);
});
