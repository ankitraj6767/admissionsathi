// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdmissionPlanner } from '@/components/planner/admission-planner';
import { createPlan, decodePlans, encodePlans, PLANNER_STORAGE_KEY } from '@/lib/admission-planner';

const mocks = vi.hoisted(() => ({
    fetch: vi.fn(),
    download: vi.fn(),
    tray: ['fixture-college'],
    query: '',
}));

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(mocks.query) }));
vi.mock('@/hooks/use-comparison', () => ({ useComparison: () => ({ ready: true, slugs: mocks.tray, max: 4 }) }));
vi.mock('@/components/ui/intent-link', () => ({
    IntentLink: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock('@/lib/planner-calendar', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/lib/planner-calendar')>(),
    downloadPlannerCalendar: mocks.download,
}));

beforeEach(() => {
    window.localStorage.removeItem(PLANNER_STORAGE_KEY);
    vi.resetAllMocks();
    mocks.query = '';
    mocks.tray = ['fixture-college'];
    vi.stubGlobal('fetch', mocks.fetch);
    mocks.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
            colleges: [{ slug: 'fixture-college', name: 'Catalogue College', location: 'Pune', programmes: ['B.Tech', 'MBA'] }],
            missingCount: 0,
        }),
    });
});

afterEach(() => vi.unstubAllGlobals());

describe('browser-private planner import', () => {
    it('reviews the comparison tray only on request, keeps the manual draft and prior progress, and adds a blank-date plan once', async () => {
        const existing = { ...createPlan({ college: 'Existing plan', programme: 'MBA', targetDate: '2028-01-01' }, 'existing'), completed: ['submit' as const], status: 'applied' as const };
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([existing]));
        render(<AdmissionPlanner />);

        const review = screen.getByRole('button', { name: 'Review comparison tray (1)' });
        await waitFor(() => expect(review).toBeEnabled());
        expect(mocks.fetch).not.toHaveBeenCalled();
        const manual = screen.getByRole('region', { name: 'Add a college' });
        fireEvent.change(within(manual).getByLabelText('College or university'), { target: { value: 'Manual draft' } });
        fireEvent.change(within(manual).getByLabelText(/Personal target date/), { target: { value: '2028-06-01' } });
        fireEvent.click(review);
        const importProgramme = await screen.findByLabelText('Source-linked programme (optional)');
        fireEvent.change(importProgramme, { target: { value: 'B.Tech' } });

        expect(mocks.fetch).toHaveBeenCalledWith('/api/admission-planner/catalogue?slugs=fixture-college', expect.objectContaining({ credentials: 'omit', cache: 'no-store' }));
        expect(screen.queryByRole('article', { name: 'Catalogue College' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Add Catalogue College to planner' }));
        const imported = await screen.findByRole('article', { name: 'Catalogue College' });
        expect(within(imported).getByText('B.Tech')).toBeInTheDocument();
        expect(within(imported).getByText('Personal target: Not set')).toBeInTheDocument();
        expect(within(imported).getByRole('link', { name: /Catalogue profile/ })).toHaveAttribute('href', '/colleges/fixture-college');
        expect(screen.getByRole('button', { name: 'Catalogue College already in planner' })).toBeDisabled();
        expect(within(manual).getByLabelText('College or university')).toHaveValue('Manual draft');
        expect(within(manual).getByLabelText(/Personal target date/)).toHaveValue('2028-06-01');
        await waitFor(() => {
            const stored = decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY));
            expect(stored).toHaveLength(2);
            expect(stored?.find((plan) => plan.id === 'existing')).toEqual(existing);
            expect(stored?.find((plan) => plan.catalogueSlug === 'fixture-college')).toMatchObject({
                college: 'Catalogue College', programme: 'B.Tech', targetDate: '', completed: [], status: 'planning',
            });
        });

        fireEvent.click(within(imported).getByRole('button', { name: 'Edit details' }));
        fireEvent.change(within(imported).getByLabelText('College or university'), { target: { value: 'My different college' } });
        fireEvent.click(within(imported).getByRole('button', { name: 'Save details' }));
        const changed = await screen.findByRole('article', { name: 'My different college' });
        expect(within(changed).queryByRole('link', { name: /Catalogue profile/ })).not.toBeInTheDocument();
    });

    it('reviews a direct comparison selection without merging the local tray or automatically adding plans', async () => {
        mocks.query = 'college=linked-a&college=linked-b';
        mocks.fetch.mockResolvedValueOnce({ ok: true, json: async () => ({
            colleges: [{ slug: 'linked-a', name: 'Linked College', location: 'Delhi', programmes: [] }],
            missingCount: 1,
        }) });
        render(<AdmissionPlanner />);
        const button = screen.getByRole('button', { name: 'Review selected colleges (2)' });
        await waitFor(() => expect(button).toBeEnabled());
        expect(mocks.fetch).not.toHaveBeenCalled();
        fireEvent.click(button);
        await screen.findByText('1 selection is unavailable in the published catalogue. No names or dates have been guessed.');
        expect(mocks.fetch).toHaveBeenCalledWith('/api/admission-planner/catalogue?slugs=linked-a%2Clinked-b', expect.anything());
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([]);
        expect(screen.getByRole('button', { name: 'Add Linked College to planner' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Download calendar (.ics)' })).toBeDisabled();
    });

    it('exports only through a local file action after the student enters a personal date', async () => {
        render(<AdmissionPlanner />);
        const download = screen.getByRole('button', { name: 'Download calendar (.ics)' });
        expect(download).toBeDisabled();
        const manual = screen.getByRole('region', { name: 'Add a college' });
        await waitFor(() => expect(within(manual).getByRole('button', { name: /Add to my plan/i })).toBeEnabled());
        fireEvent.change(within(manual).getByLabelText('College or university'), { target: { value: 'Personal plan' } });
        fireEvent.change(within(manual).getByLabelText(/Personal target date/), { target: { value: '2028-02-29' } });
        fireEvent.click(within(manual).getByRole('button', { name: /Add to my plan/i }));
        await waitFor(() => expect(download).toBeEnabled());
        fireEvent.click(download);
        expect(mocks.download).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ college: 'Personal plan', targetDate: '2028-02-29' })], false, expect.any(Date));
        expect(mocks.fetch).not.toHaveBeenCalled();
    });
    it('requires explicit historical export and checks the latest date at download', async () => {
        const past = createPlan({ college: 'Past plan', programme: '', targetDate: '2000-01-01' }, 'past');
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([past]));
        render(<AdmissionPlanner />);
        await screen.findByRole('article', { name: 'Past plan' });
        const download = screen.getByRole('button', { name: 'Download calendar (.ics)' });
        expect(download).toBeDisabled();
        fireEvent.click(screen.getByRole('checkbox', { name: /include 1 past personal date/i }));
        expect(download).toBeEnabled();
        expect(mocks.download).not.toHaveBeenCalled();
        fireEvent.click(download);
        expect(mocks.download).toHaveBeenCalledExactlyOnceWith([past], true, expect.any(Date));
        fireEvent.click(screen.getByRole('checkbox', { name: /include 1 past personal date/i }));
        const upcoming = { ...past, targetDate: '2099-01-01' };
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([upcoming]));
        fireEvent(window, new Event('focus'));
        expect(download).toBeEnabled();
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([past]));
        fireEvent.click(download);
        expect(mocks.download).toHaveBeenCalledTimes(1);
        expect(screen.getByText('No active plans have a personal target date in the selected scope now.')).toBeInTheDocument();
    });

});
