// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnalyticsProvider } from '@/components/analytics/analytics-provider';

const mocks = vi.hoisted(() => ({ path: '/', capture: vi.fn(), page: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => mocks.path, useSearchParams: () => new URLSearchParams('utm_source=fixture') }));
vi.mock('next/script', () => ({ default: ({ id, src }: { id?: string; src?: string }) => <span data-testid="marketing-script">{id ?? src}</span> }));
vi.mock('@/lib/analytics/client', () => ({ captureUtm: mocks.capture, trackPageView: mocks.page }));

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_GA_MEASUREMENT_ID', 'fixture_ga');
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', 'fixture_gtm');
    vi.stubEnv('NEXT_PUBLIC_META_PIXEL_ID', 'fixture_meta');
});
afterEach(() => vi.unstubAllEnvs());

describe('route-scoped analytics scripts and tracker', () => {
    it.each(['/admin/users/fixture', '/dashboard/saved', '/account', '/newsletter/confirm', '/compare-colleges', '/compare-programmes', '/college-match', '/filtered/college-match', '/%61dmin', '/login', '/resource-access/fixture'])('does not mount marketing scripts or tracking on direct %s', path => {
        mocks.path = path;
        render(<AnalyticsProvider />);
        expect(screen.queryByTestId('marketing-script')).toBeNull();
        expect(mocks.capture).not.toHaveBeenCalled();
        expect(mocks.page).not.toHaveBeenCalled();
    });

    it('retains configured scripts and tracking for public catalogue', () => {
        mocks.path = '/colleges/example';
        render(<AnalyticsProvider />);
        expect(screen.getAllByTestId('marketing-script')).toHaveLength(4);
        expect(mocks.capture).toHaveBeenCalled();
        expect(mocks.page).toHaveBeenCalledWith('/colleges/example?utm_source=fixture');
    });
});
