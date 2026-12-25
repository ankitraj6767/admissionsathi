// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ actor: vi.fn(), data: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocked.refresh }) }));
vi.mock('@/lib/auth/session', () => ({ requireAuthPage: mocked.actor }));
vi.mock('@/services/application-readiness.service', () => ({ getApplicationReadiness: mocked.data }));
vi.mock('@/components/dashboard/readiness-note-editor', () => ({ ReadinessNoteEditor: () => <div>Private editor</div> }));
import ApplicationReadinessPage from '@/app/(public)/dashboard/application-readiness/page';

describe('application readiness board', () => {
    it('renders current catalogue links and separately labeled reviewed notice dates, never fabricated hidden-college links', async () => {
        mocked.actor.mockResolvedValue({ id: 'owner' });
        mocked.data.mockResolvedValue({
            status: 'ready', page: 1, hasNext: true, today: '2026-12-28', futurePublished: 1, otherUpcoming: 1, reviewedOn: '2026-12-26',
            items: [
                {
                    id: 'saved-1', available: true, label: 'Current college', slug: 'current-college', location: 'Delhi', note: '', noteRevision: 'hash',
                    website: 'https://institution.example/', moreProgrammes: false,
                    programmes: [{ id: 'p1', name: 'Current programme', sourceUrl: 'https://institution.example/admissions' }],
                    notices: [{ id: 'n1', programmes: ['Exact issuer programme'], cycle: '2027', kind: 'Counselling schedule', summary: 'Issuer timetable.', limitation: 'Check latest correction.', sourceUrl: 'https://institution.example/official-notice', sourceAccess: 'issuer-source', milestones: [{ label: 'Document submission', timingLabel: '28 Dec 2026 at 11:00 (time as stated; zone not specified)', certainty: 'tentative', certaintyLabel: 'Tentative only', period: 'current-day' }] }],
                },
                { id: 'saved-2', available: false, label: 'Old saved label', note: 'My old note', noteRevision: 'hash2' },
            ],
        });
        render(await ApplicationReadinessPage({ searchParams: Promise.resolve({}) }));
        expect(mocked.actor).toHaveBeenCalled();
        expect(mocked.data).toHaveBeenCalledWith('owner', 1, expect.any(Date));
        expect(screen.getByRole('link', { name: 'Current admissions listing' })).toHaveAttribute('href', '/colleges/current-college/admissions');
        expect(screen.getByRole('link', { name: /Read original issuer notice/ })).toHaveAttribute('href', 'https://institution.example/official-notice');
        expect(screen.getByText('Tentative only')).toBeInTheDocument();
        expect(screen.getByText(/zone not specified/)).toBeInTheDocument();
        expect(screen.getByText('Public listing unavailable')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Old saved label' })).not.toBeInTheDocument();
        expect(screen.getByText(/My old note/)).toBeInTheDocument();
        expect(screen.getAllByText('Private editor')).toHaveLength(1);
        expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute('href', '/dashboard/application-readiness?page=2');
    });
    it('does not claim an empty account when reads fail', async () => {
        mocked.actor.mockResolvedValue({ id: 'owner' });
        mocked.data.mockResolvedValue({ status: 'unavailable' });
        render(await ApplicationReadinessPage({ searchParams: Promise.resolve({}) }));
        expect(screen.getByText('Your saved college board is temporarily unavailable')).toBeInTheDocument();
        expect(screen.queryByText('Start by saving a college')).not.toBeInTheDocument();
        mocked.refresh.mockClear();
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry loading' })); });
        expect(mocked.refresh).toHaveBeenCalledOnce();
    });
});
