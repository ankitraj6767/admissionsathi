import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));

/** Never inherit a live DB URI or delivery provider in an offline quality gate. */
export function offlineReleaseEnv(source = process.env) {
    return {
        ...source,
        MONGODB_URI: 'mongodb://127.0.0.1:27017/admission-sathi',
        MONGODB_DB_NAME: 'admission-sathi',
        AUTH_SECRET: 'build-time-placeholder-secret-value',
        EMAIL_PROVIDER: 'console',
        SMS_PROVIDER: 'console',
        WHATSAPP_PROVIDER: 'console',
        AI_PROVIDER: 'mock',
        STORAGE_PROVIDER: 'local',
    };
}

export function releaseSteps({ testsOnly = false } = {}) {
    const scriptTests = readdirSync(join(root, 'scripts')).filter(name => name.endsWith('.test.mjs')).sort().map(name => join('scripts', name));
    const steps = [
        ['Lint', ['node_modules/eslint/bin/eslint.js', '.']],
        ['Unit tests', ['node_modules/vitest/vitest.mjs', 'run', 'tests/unit', '--maxWorkers=3', '--testTimeout=30000']],
        ['Offline evidence/migration tests', ['--conditions=react-server', '--import', 'tsx', '--test', ...scriptTests]],
    ];
    if (!testsOnly) steps.push(
        ['Build directory views', ['--conditions=react-server', '--import', 'tsx', 'scripts/build-directory-views.ts']],
        ['Production build with fail-closed placeholders', ['node_modules/next/dist/bin/next', 'build']],
        ['No-ISR build gate', ['scripts/verify-no-isr.mjs']],
    );
    return steps;
}

function main() {
    const args = process.argv.slice(2);
    if (args.some(arg => arg !== '--tests-only')) {
        console.error('Usage: node scripts/verify-release.mjs [--tests-only]');
        return 2;
    }
    const env = offlineReleaseEnv();
    for (const [label, args] of releaseSteps({ testsOnly: args.includes('--tests-only') })) {
        console.log('\n=== ' + label + ' ===');
        const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit', shell: false });
        if (result.error || result.status !== 0) {
            console.error('Release gate failed: ' + label);
            return result.status ?? 1;
        }
    }
    console.log('\nOffline release gate passed. Live deployment and database verification are separate.');
    return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main();
