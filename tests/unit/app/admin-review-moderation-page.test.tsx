// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ require: vi.fn(), read: vi.fn(), list: vi.fn(), count: vi.fn(), redirect: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mock.require }));
vi.mock('@/services/admin/crud.service', () => ({ getResourceDoc: mock.read, listResourceDocs: mock.list, countByStatus: mock.count }));
vi.mock('@/components/admin/resource-form-loader', () => ({ ResourceFormLoader: () => <div>Generic write form</div> }));
vi.mock('@/components/admin/review-moderation-panel', () => ({ ReviewModerationPanel: ({ note }: { note?: string }) => <div>Dedicated moderation: {note}</div> }));
vi.mock('@/components/admin/data-table', () => ({ DataTable: ({ canUpdate, canDelete }: { canUpdate: boolean; canDelete: boolean }) => <p>Generic write: {String(canUpdate)} / delete: {String(canDelete)}</p> }));
vi.mock('@/services/admin/publication-preflight.service', () => ({ publicationPublicRoute: vi.fn(), reviewPublication: vi.fn() }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); }, redirect: (path: string) => { throw new Error('REDIRECT:' + path); } }));
import AdminResourceDetail from '@/app/admin/[resource]/[id]/page';
import AdminResourceList from '@/app/admin/[resource]/page';
import AdminResourceCreate from '@/app/admin/[resource]/new/page';
const actor = { roles: ['content_manager'], permissions: ['review.moderate'] };
describe('authorized review screens use dedicated workflow', () => {
    it('detail shows original submitted text read-only and moderation controls without generic editor', async () => {
        mock.require.mockResolvedValue(actor);
        mock.read.mockResolvedValue({ _id: 'fixture', title: 'Original review', reviewText: 'Submitted student wording', ratings: { overall: 4 }, moderationStatus: 'pending', moderationNote: 'Internal note' });
        render(await AdminResourceDetail({ params: Promise.resolve({ resource: 'reviews', id: 'fixture' }) }));
        expect(screen.getByText('Submitted student wording')).toBeInTheDocument();
        expect(screen.getByText('Dedicated moderation: Internal note')).toBeInTheDocument();
        expect(screen.queryByText('Generic write form')).toBeNull();
        expect(screen.queryByRole('textbox')).toBeNull();
    });
    it('removes generic review new/delete/edit controls and redirects direct create route', async () => {
        mock.require.mockResolvedValue(actor);
        mock.list.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20, totalPages: 1 });
        mock.count.mockResolvedValue({});
        // The route now streams the records after the authorized heading.
        await act(async () => {
            render(await AdminResourceList({ params: Promise.resolve({ resource: 'reviews' }), searchParams: Promise.resolve({}) }));
        });
        expect(await screen.findByText('Generic write: false / delete: false')).toBeInTheDocument();
        expect(screen.queryByText('New review')).toBeNull();
        await expect(AdminResourceCreate({ params: Promise.resolve({ resource: 'reviews' }) })).rejects.toThrow('REDIRECT:/admin/reviews');
    });
});
