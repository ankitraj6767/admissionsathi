import { describe, expect, it } from 'vitest';
import { assessIndex, declaredIndex, INDEX_READINESS_GROUPS, requireReadinessAccess, readinessGroup, type IndexSpec } from '@/lib/admin/production-index-readiness';
import '@/db/models';
import { mongoose } from '@/db/connect';

const wanted: IndexSpec = { model: 'NewsletterSubscription', name: 'pendingCleanupAt_1', key: { pendingCleanupAt: 1 }, purpose: 'Cleanup', expireAfterSeconds: 0, partialFilterExpression: { status: 'pending', retainsConsentHistory: false } };
const matching = { name: wanted.name, key: wanted.key, expireAfterSeconds: 0, partialFilterExpression: { retainsConsentHistory: false, status: 'pending' } };
describe('index metadata policy', () => {
    it('checks exact index name, ordered keys, TTL, partial filter and defaults', () => {
        expect(assessIndex(wanted, { records: [matching], complete: true }).status).toBe('present');
        expect(assessIndex(wanted, { records: [{ ...matching, expireAfterSeconds: 60 }], complete: true }).status).toBe('review');
        expect(assessIndex(wanted, { records: [{ ...matching, partialFilterExpression: { status: 'pending' } }], complete: true }).status).toBe('review');
        expect(assessIndex(wanted, { records: [{ ...matching, hidden: true }], complete: true }).status).toBe('review');
        expect(assessIndex(wanted, { records: [{ ...matching, collation: { locale: 'en' } }], complete: true }).status).toBe('review');
        const compound: IndexSpec = { model: 'User', name: 'example', key: { first: 1, second: -1 }, purpose: 'Example', unique: true, sparse: true };
        expect(assessIndex(compound, { records: [{ name: 'example', key: { second: -1, first: 1 }, unique: true, sparse: true }], complete: true }).status).toBe('review');
        expect(assessIndex(compound, { records: [{ name: 'example', key: compound.key, unique: true }], complete: true }).status).toBe('review');
    });
    it('distinguishes missing, mismatched names, incomplete and unavailable inventories, without leaking metadata', () => {
        const result = assessIndex(wanted, { records: [{ ...matching, name: 'private-existing-name' }], complete: true });
        expect(result.status).toBe('review');
        expect(JSON.stringify(result)).not.toContain('private-existing-name');
        expect(assessIndex(wanted, { records: [], complete: true }).status).toBe('missing');
        expect(assessIndex(wanted, { records: [], complete: false }).status).toBe('unknown');
        expect(assessIndex(wanted, null).status).toBe('unknown');
        expect(assessIndex(wanted, { records: [], complete: true, collectionMissing: true }).status).toBe('missing');
    });
    it('requires both strongest existing admin permissions', () => {
        expect(() => requireReadinessAccess({ roles: ['super_admin'], permissions: ['settings.manage'] })).toThrow();
        expect(() => requireReadinessAccess({ roles: ['super_admin'], permissions: ['integration.manage'] })).toThrow();
        expect(() => requireReadinessAccess({ roles: ['student'], permissions: ['integration.manage', 'settings.manage'] })).toThrow();
        expect(() => requireReadinessAccess({ roles: ['super_admin'], permissions: ['integration.manage', 'settings.manage'] })).not.toThrow();
        expect(readinessGroup('users')).toBeUndefined();
    });
    it('checks reviewed specs against current Mongoose declarations, without database access', () => {
        for (const group of INDEX_READINESS_GROUPS) {
            expect(new Set(group.specs.map(spec => spec.model)).size).toBeLessThanOrEqual(5);
            for (const spec of group.specs) {
                const model = mongoose.models[spec.model];
                expect(model, spec.model).toBeDefined();
                // The mailbox verification deployment may be separate; its exact
                // planned index should report unknown until that schema arrives.
                if (spec.name === 'emailVerification.delivery_1_emailVerification.expiresAt_1' && !model.schema.path('emailVerification')) continue;
                expect(declaredIndex(spec, model.schema.indexes()), spec.model + '.' + spec.name).toBe(true);
            }
        }
    });
});
