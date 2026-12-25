import { describe, expect, it } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import { readDashboardSection } from '@/lib/dashboard-read-health';

describe('independent dashboard read health', () => {
    it('keeps healthy empty, zero and nonempty values unchanged', async () => {
        expect(await readDashboardSection(async () => [])).toEqual([]);
        expect(await readDashboardSection(async () => 0)).toBe(0);
        expect(await readDashboardSection(async () => ['owner-record'])).toEqual(['owner-record']);
    });
    it('discards degraded partial fallbacks and thrown private errors', async () => {
        expect(await readDashboardSection(async () => { markReadFailure(); return ['partial']; })).toBeNull();
        expect(await readDashboardSection(async () => { throw new Error('private error'); })).toBeNull();
    });
    it('isolates sibling concurrent account reads', async () => {
        const results = await Promise.all([
            readDashboardSection(async () => { await Promise.resolve(); markReadFailure(); return []; }),
            readDashboardSection(async () => { await Promise.resolve(); return ['healthy']; }),
        ]);
        expect(results).toEqual([null, ['healthy']]);
    });
});
