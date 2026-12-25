import { resolveMongoDatabaseName } from '@/lib/mongodb-config';

export interface DemoSeedCredentials {
    adminEmail: string;
    adminPassword: string;
    studentEmail: string;
    studentPassword: string;
    staffPassword: string;
}

const STAFF_PREFIXES = ['content', 'colleges', 'exams', 'predictors', 'leads', 'finance', 'support', 'analyst'];

/** Validate the destructive demo target and all credentials before any database access. */
export function requireDemoSeedConfiguration(source: NodeJS.ProcessEnv): DemoSeedCredentials {
    if (source.NODE_ENV === 'production' || source.VERCEL || source.VERCEL_ENV) {
        throw new Error('Demonstration seeds are disabled on deployed environments.');
    }
    let uri: URL;
    try {
        uri = new URL(source.MONGODB_URI ?? '');
    } catch {
        throw new Error('Demo seed requires an explicit local MongoDB URI.');
    }
    if (uri.protocol !== 'mongodb:' || !['localhost', '127.0.0.1', '[::1]'].includes(uri.hostname)
        || uri.searchParams.has('replicaSet')) {
        throw new Error('Demo seed requires a standalone loopback MongoDB instance; remote clusters are not supported.');
    }
    const database = resolveMongoDatabaseName(source.MONGODB_URI ?? '', source.MONGODB_DB_NAME);
    if (!/^[a-z0-9_-]+[-_](dev|demo|test)$/i.test(database) || source.SEED_CONFIRM_DATABASE !== database) {
        throw new Error('Demo seed requires a dedicated database ending in _dev, _demo or _test (or hyphen equivalent) and matching SEED_CONFIRM_DATABASE.');
    }
    const passwordKeys = ['SEED_SUPER_ADMIN_PASSWORD', 'SEED_STUDENT_PASSWORD', 'SEED_STAFF_PASSWORD'] as const;
    const passwords = passwordKeys.map((key) => {
        const password = source[key] ?? '';
        if (password.length < 16 || Buffer.byteLength(password) > 72
            || password.trim() !== password || !/[a-z]/.test(password) || !/[A-Z]/.test(password)
            || !/[0-9]/.test(password) || /^(replace|change|your|example|password)/i.test(password)) {
            throw new Error(key + ' must be an explicit strong password (16+ characters, at most 72 UTF-8 bytes, upper/lowercase and digit).');
        }
        return password;
    });
    if (new Set(passwords).size !== passwords.length) throw new Error('Demo seed passwords must be distinct.');
    const adminEmail = (source.SEED_SUPER_ADMIN_EMAIL ?? 'admin@admissionsathi.org').trim().toLowerCase();
    const studentEmail = (source.SEED_STUDENT_EMAIL ?? 'student@admissionsathi.org').trim().toLowerCase();
    const emails = [adminEmail, studentEmail, ...STAFF_PREFIXES.map((prefix) => prefix + '@admissionsathi.org')];
    if (new Set(emails).size !== emails.length || emails.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        throw new Error('Demo account emails must be valid and distinct from each other and staff accounts.');
    }
    return { adminEmail, studentEmail, adminPassword: passwords[0], studentPassword: passwords[1], staffPassword: passwords[2] };
}
