import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { offlineReleaseEnv, releaseSteps } from './verify-release.mjs';

test('release verification never inherits a live MongoDB or delivery provider', () => {
    const inherited = { MONGODB_URI: 'mongodb+srv://example.invalid/live', MONGODB_DB_NAME: 'production', AUTH_SECRET: 'real-secret-not-for-testing', EMAIL_PROVIDER: 'resend', SMS_PROVIDER: 'twilio', AI_PROVIDER: 'openai', PATH: '/safe/path' };
    const env = offlineReleaseEnv(inherited);
    assert.equal(env.ADMISSIONSATHI_OFFLINE_BUILD, '1');
    assert.equal(env.MONGODB_URI, '');
    assert.equal(env.MONGODB_DB_NAME, '');
    assert.equal(env.AUTH_SECRET, '');
    assert.equal(env.EMAIL_PROVIDER, 'console');
    assert.equal(env.SMS_PROVIDER, 'console');
    assert.equal(env.AI_PROVIDER, 'mock');
    assert.equal(env.PATH, inherited.PATH);
    assert.equal(inherited.MONGODB_DB_NAME, 'production');
});

test('gate includes offline import tests without invoking migrations or seeding', () => {
    const steps = releaseSteps();
    const commands = JSON.stringify(steps);
    assert.match(commands, /import-verified-programmes-cohort2\.test\.mjs/);
    assert.match(commands, /import-verified-programme-fees\.test\.mjs/);
    assert.match(commands, /verify-no-isr\.mjs/);
    assert.doesNotMatch(commands, /db:seed|--apply|--database=/);
    assert.ok(!releaseSteps({ testsOnly: true }).some(([name]) => name.includes('Production build')));
});

test('CLI plan executes without touching the environment or running child gates', () => {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL('./verify-release.mjs', import.meta.url)), '--plan'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Production build with fail-closed placeholders/);
    assert.match(result.stdout, /No-ISR build gate/);
    const only = spawnSync(process.execPath, [fileURLToPath(new URL('./verify-release.mjs', import.meta.url)), '--tests-only', '--plan'], { encoding: 'utf8' });
    assert.equal(only.status, 0);
    assert.doesNotMatch(only.stdout, /Production build/);
});
