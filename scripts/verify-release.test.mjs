import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offlineReleaseEnv, releaseSteps } from './verify-release.mjs';

test('release verification never inherits a live MongoDB or delivery provider', () => {
    const inherited = { MONGODB_URI: 'mongodb+srv://example.invalid/live', MONGODB_DB_NAME: 'production', AUTH_SECRET: 'real-secret-not-for-testing', EMAIL_PROVIDER: 'resend', SMS_PROVIDER: 'twilio', AI_PROVIDER: 'openai', PATH: '/safe/path' };
    const env = offlineReleaseEnv(inherited);
    assert.equal(env.MONGODB_URI, 'mongodb://127.0.0.1:27017/admission-sathi');
    assert.equal(env.MONGODB_DB_NAME, 'admission-sathi');
    assert.equal(env.AUTH_SECRET, 'build-time-placeholder-secret-value');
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
