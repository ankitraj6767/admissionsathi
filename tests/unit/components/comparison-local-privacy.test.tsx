// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }));
import { COMPARE_STORAGE_KEY, useComparison } from '@/hooks/use-comparison';
describe('comparison local storage', () => {
    it('protects corrupted storage from overwrite and preserves volatile edits while telemetry excludes selected slug', () => {
        localStorage.setItem(COMPARE_STORAGE_KEY, '{private malformed data');
        const { result } = renderHook(() => useComparison());
        expect(result.current.storageAvailable).toBe(false);
        act(() => { result.current.add('private-college'); });
        act(() => { expect(result.current.replace(['private-college'])).toEqual({ persisted: false }); });
        expect(result.current.slugs).toEqual(['private-college']);
        expect(localStorage.getItem(COMPARE_STORAGE_KEY)).toBe('{private malformed data');
        expect(mocks.track).toHaveBeenCalledWith({ name: 'college_compare', properties: { count: 1 } });
        expect(JSON.stringify(mocks.track.mock.calls)).not.toContain('private-college');
        act(() => {
            localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(['other-tab']));
            window.dispatchEvent(new StorageEvent('storage', { key: COMPARE_STORAGE_KEY }));
        });
        expect(result.current.slugs).toEqual(['private-college']);
        expect(result.current.storageAvailable).toBe(false);
    });
});
