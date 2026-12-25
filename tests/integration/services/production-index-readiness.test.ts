import { describe, expect, it } from 'vitest';
import { mongoose } from '@/db/connect';
import { NewsletterSubscription } from '@/db/models/newsletter.model';
import { assessIndex, INDEX_READINESS_GROUPS } from '@/lib/admin/production-index-readiness';

describe('local MongoDB index metadata compatibility', () => {
    it('matches unique sparse and partial TTL definitions in an ephemeral fixture', async () => {
        await NewsletterSubscription.init();
        const db = mongoose.connection.db!;
        const cursor = db.collection(NewsletterSubscription.collection.name).listIndexes({ batchSize: 65, maxTimeMS: 2000, timeoutMS: 3000, timeoutMode: 'cursorLifetime' });
        const rows: Record<string, unknown>[] = [];
        try {
            for (let i = 0; i < 65; i++) {
                const row = await cursor.next();
                if (!row) break;
                rows.push(row);
            }
        } finally { await cursor.close(); }
        expect(rows.length).toBeLessThan(65);
        const expected = INDEX_READINESS_GROUPS.find(group => group.key === 'communication')!.specs.filter(spec => spec.model === 'NewsletterSubscription');
        for (const spec of expected) expect(assessIndex(spec, { records: rows, complete: true }).status, spec.name).toBe('present');
    });
});
