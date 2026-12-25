import { describe, expect, it } from 'vitest';
import { requireDemoSeedConfiguration } from '@/db/seeds/seed-safety';

const configuration: NodeJS.ProcessEnv = {
    NODE_ENV: 'development',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/admission_test',
    SEED_CONFIRM_DATABASE: 'admission_test',
    SEED_SUPER_ADMIN_PASSWORD: 'LocalAdmin123456789',
    SEED_STUDENT_PASSWORD: 'LocalStudent123456789',
    SEED_STAFF_PASSWORD: 'LocalStaff123456789',
};

describe('demonstration seed safety', () => {
    it('allows explicitly configured local test databases and distinct credentials', () => {
        expect(requireDemoSeedConfiguration(configuration).adminPassword).toBe(configuration.SEED_SUPER_ADMIN_PASSWORD);
    });
    it.each([
        { NODE_ENV: 'production' }, { VERCEL_ENV: 'preview' }, { VERCEL: '1' },
        { MONGODB_URI: 'mongodb+srv://example.mongodb.net/admission_test' },
        { MONGODB_URI: 'mongodb://remote.example/admission_test' },
        { MONGODB_URI: 'mongodb://localhost/admission_test?replicaSet=rs' },
        { MONGODB_DB_NAME: 'production', SEED_CONFIRM_DATABASE: 'production' },
        { SEED_CONFIRM_DATABASE: '' }, { SEED_STAFF_PASSWORD: '' },
        { SEED_STAFF_PASSWORD: 'short' }, { SEED_STAFF_PASSWORD: configuration.SEED_SUPER_ADMIN_PASSWORD },
        { SEED_STUDENT_EMAIL: 'content@admissionsathi.org' },
    ] satisfies Partial<NodeJS.ProcessEnv>[])('rejects unsafe configuration %#', (override) => {
        expect(() => requireDemoSeedConfiguration({ ...configuration, ...override })).toThrow();
    });
});
