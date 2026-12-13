import { expect, it, vi } from 'vitest';
import { cached } from '@/lib/cache';
import { markReadFailure } from '@/lib/db-read-context';

const { after, entries, refreshes } = vi.hoisted(() => ({
    after: vi.fn<(work: Promise<void>) => void>(),
    entries: new Map<string, unknown>(),
    refreshes: new Set<string>(),
}));
vi.mock('next/server', () => ({ after }));
vi.mock('next/cache', () => ({
    unstable_cache: (load: (slug: string) => Promise<unknown>) => async (slug: string) => {
        if (!entries.has(slug)) entries.set(slug, await load(slug));
        else if (refreshes.has(slug)) {
            void load(slug).then((value) => entries.set(slug, value)).catch(() => undefined);
        }
        return entries.get(slug);
    },
}));

it('tracks only outstanding refreshes and preserves the last good result on a failed refresh', async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => { finish = resolve; });
    const loader = vi.fn(async (slug: string) => {
        if (refreshes.has(slug)) {
            await gate;
            markReadFailure();
            return [];
        }
        return [slug];
    });
    const read = cached(loader, ['refresh']);
    await read('one');
    await read('two');
    expect(after).not.toHaveBeenCalled();

    refreshes.add('one');
    expect(await read('one')).toEqual(['one']);
    expect(await read('two')).toEqual(['two']);
    expect(after).toHaveBeenCalledTimes(1);
    const tracked = after.mock.calls[0]![0];
    const settled = vi.fn();
    void tracked.then(settled);
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
    finish();
    await tracked;
    expect(settled).toHaveBeenCalledOnce();
    expect(entries.get('one')).toEqual(['one']);
    expect(loader).toHaveBeenCalledTimes(3);
});
