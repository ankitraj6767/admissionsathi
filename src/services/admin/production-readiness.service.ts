import 'server-only';
import { connectToDatabase, mongoose } from '@/db/connect';
import '@/db/models';
import { env } from '@/lib/env';
import { configuredCapabilityOrigin, newsletterProviderAvailable } from '@/lib/newsletter-capabilities';
import { isUnsafeProductionAuthSecret } from '@/lib/auth/secret-safety';
import { INDEX_INVENTORY_LIMIT, assessIndex, declaredIndex, readinessGroup, requireReadinessAccess,
    type IndexReadinessActor, type IndexReadinessGroup, type IndexCheckRow, type Inventory } from '@/lib/admin/production-index-readiness';
import { AuthorizationError } from '@/lib/auth/rbac';

type ConfigValue = Pick<typeof env, 'EMAIL_PROVIDER' | 'RESEND_API_KEY' | 'EMAIL_FROM' | 'AUTH_SECRET' | 'CAPABILITY_EMAIL_ORIGIN'>;
export function readinessConfiguration(config: ConfigValue, autoIndex: boolean) {
    // Only booleans leave this function; never echo configured origin or credentials.
    return {
        autoIndexDisabled: !autoIndex,
        resendConfigured: config.EMAIL_PROVIDER === 'resend' && Boolean(config.RESEND_API_KEY?.trim()) && Boolean(config.EMAIL_FROM.trim()),
        capabilityOriginConfigured: configuredCapabilityOrigin(config.CAPABILITY_EMAIL_ORIGIN) !== null,
        authSecretConfigured: !isUnsafeProductionAuthSecret(config.AUTH_SECRET),
        capabilityEmailPrerequisites: newsletterProviderAvailable(config, config.CAPABILITY_EMAIL_ORIGIN),
    };
}
export function getReadinessConfiguration(actor: IndexReadinessActor) {
    requireReadinessAccess(actor);
    return readinessConfiguration(env, process.env.MONGOOSE_AUTO_INDEX === 'true' || env.NODE_ENV === 'test');
}

/** Fixed collection supplied by the reviewed schema map. No listCollections or record reads. */
async function readIndexMetadata(modelName: string): Promise<Inventory | null> {
    const model = mongoose.models[modelName];
    const db = mongoose.connection.db;
    if (!model || !db) return null;
    const cursor = db.collection(model.collection.name).listIndexes({
        batchSize: INDEX_INVENTORY_LIMIT + 1, maxTimeMS: 2000, timeoutMS: 3000, timeoutMode: 'cursorLifetime',
    });
    try {
        const records: Record<string, unknown>[] = [];
        for (let index = 0; index <= INDEX_INVENTORY_LIMIT; index++) {
            const item = await cursor.next();
            if (!item) return { records, complete: true };
            if (index === INDEX_INVENTORY_LIMIT) return { records, complete: false };
            records.push(item);
        }
        return { records, complete: false };
    } catch (error) {
        // NamespaceNotFound is explicit absence. Unauthorized/outage/other errors are not.
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 26) return { records: [], complete: true, collectionMissing: true };
        return null;
    } finally { await cursor.close().catch(() => undefined); }
}

/** Explicit GET opt-in, at most five fixed collections, each bounded to 65 index records. */
export async function inspectReadinessIndexes(actor: IndexReadinessActor, groupKey: IndexReadinessGroup): Promise<IndexCheckRow[]> {
    requireReadinessAccess(actor);
    const group = readinessGroup(groupKey);
    if (!group) throw new AuthorizationError();
    const unknown = (detail: string): IndexCheckRow[] => group.specs.map(expected => ({ expected, status: 'unknown', detail }));
    // A production diagnostic must not initiate Mongoose index creation. Tests
    // may exercise the read against an already-created ephemeral DB separately.
    if (process.env.MONGOOSE_AUTO_INDEX === 'true' || env.NODE_ENV === 'test') return unknown('Automatic index creation enabled; diagnostic inventory skipped to avoid initiating index builds.');
    try { await connectToDatabase(); }
    catch { return unknown('Database connection unavailable. No index absence inferred.'); }
    const declared = (expected: typeof group.specs[number]) => {
        const model = mongoose.models[expected.model];
        return Boolean(model && declaredIndex(expected, model.schema.indexes()));
    };
    const names = Array.from(new Set(group.specs.filter(declared).map(expected => expected.model)));
    // Fixed small set, independent metadata operations; one collection outage
    // does not hide verified checks on the others.
    const inventory = new Map(await Promise.all(names.map(async name => [name, await readIndexMetadata(name).catch(() => null)] as const)));
    return group.specs.map(expected => declared(expected)
        ? assessIndex(expected, inventory.get(expected.model) ?? null)
        : { expected, status: 'unknown', detail: 'Expected declaration not available in this running release; compare the matching source version before migration.' });
}
