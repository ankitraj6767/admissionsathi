import { afterEach, expect, it, vi } from 'vitest';
import { invalidateTags } from '@/lib/revalidate';

const mocks = vi.hoisted(() => ({
    update: vi.fn(),
    after: vi.fn<(callback: () => Promise<void>) => void>(),
    purge: vi.fn(),
    warn: vi.fn(),
}));
vi.mock('next/cache', () => ({ updateTag: mocks.update }));
vi.mock('next/server', () => ({ after: mocks.after }));
vi.mock('@vercel/functions', () => ({ dangerouslyDeleteByTag: mocks.purge }));
vi.mock('@/lib/logger', () => ({ logger: { warn: mocks.warn } }));

afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
});

it('expires data before evicting only related public documents and sitemaps', async () => {
    vi.stubEnv('VERCEL', '1');
    invalidateTags(['courses', 'courses', 'admin-counts']);
    expect(mocks.update.mock.calls).toEqual([['courses'], ['admin-counts']]);
    expect(mocks.purge).not.toHaveBeenCalled();
    await mocks.after.mock.calls[0][0]();
    expect(mocks.purge).toHaveBeenCalledWith(['as-public-courses', 'as-public-sitemaps']);
});

it('skips CDN work locally and for admin-only updates', () => {
    vi.stubEnv('VERCEL', '0');
    invalidateTags(['settings']);
    vi.stubEnv('VERCEL', '1');
    invalidateTags(['admin-counts', 'link-health']);
    expect(mocks.after).not.toHaveBeenCalled();
});

it('reports eviction failures without failing a completed save', async () => {
    vi.stubEnv('VERCEL', '1');
    mocks.purge.mockRejectedValueOnce(new Error('unavailable'));
    invalidateTags(['homepage']);
    await mocks.after.mock.calls[0][0]();
    expect(mocks.warn).toHaveBeenCalledWith('cdn.public_refresh_failed', { tags: ['homepage'] });
});
