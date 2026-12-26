import { PassThrough } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { compareExamSources, EXAM_SOURCE_ROWS, EXAM_SOURCE_SUMMARY, EXAM_SOURCE_COHORTS } from '@/lib/admin/exam-source-review';

const mocks = vi.hoisted(() => ({ guard: vi.fn(), review: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mocks.guard }));
vi.mock('@/services/admin/exam-source-review.service', () => ({ getExamSourceReview: mocks.review }));
import Page from '@/app/admin/exams/source-review/page';

const actor = { id: 'staff', name: 'Fixture reviewer', email: 'fixture@example.invalid', roles: ['exam_manager'], permissions: ['exam.read'] };

function renderStream(tree: ReactNode) {
    let html = ''; const out = new PassThrough();
    out.on('data', chunk => { html += chunk.toString(); });
    const done = new Promise<string>((resolve, reject) => { out.on('end', () => resolve(html)); out.on('error', reject); });
    const stream = renderToPipeableStream(<html><body>{tree}</body></html>, {
        bootstrapScripts: ['/fixture.js'],
        onShellReady() { stream.pipe(out); },
        onShellError(error) { out.destroy(error as Error); },
        onError(error) { out.destroy(error as Error); },
    });
    return { html: () => html, done };
}

beforeEach(() => { vi.resetAllMocks(); mocks.guard.mockResolvedValue(actor); });

describe('exam source review workspace', () => {
    it('checks exam permission before data work', async () => {
        mocks.guard.mockRejectedValueOnce(new Error('Forbidden'));
        await expect(Page({searchParams:Promise.resolve({check:'1'})})).rejects.toThrow('Forbidden');
        expect(mocks.review).not.toHaveBeenCalled();
    });

    it('renders static source counts and exact read-only commands without touching the database', async () => {
        const html = await renderStream(await Page({searchParams: Promise.resolve({})})).done;
        expect(mocks.guard).toHaveBeenCalledExactlyOnceWith('exam.read');
        expect(mocks.review).not.toHaveBeenCalled();
        expect(html).toContain('Distinct reviewed exam identities');
        expect(html).toContain('>' + EXAM_SOURCE_SUMMARY.identities + '<');
        expect(html).toContain('>' + EXAM_SOURCE_SUMMARY.calendarMilestones + '<');
        expect(html).toContain('Database not checked.');
        expect(html).toContain('--offline --cohort 1');
        expect(html).toContain('--database admissionssathi --cohort ' + EXAM_SOURCE_COHORTS.at(-1)!.cohort);
        expect(html).not.toContain('--apply');
        expect(html).not.toContain('fixture@example.invalid');
    });

    it('streams the reviewed source summary while an authorized optional check is pending', async () => {
        let finish!: (value: null) => void;
        mocks.review.mockReturnValue(new Promise<null>(resolve => { finish = resolve; }));
        const result = renderStream(await Page({searchParams:Promise.resolve({check:'1'})}));
        try {
            expect(mocks.review).toHaveBeenCalledExactlyOnceWith(actor);
            await vi.waitFor(() => expect(result.html()).toContain('Checking current exam catalogue'));
            expect(result.html()).toContain('>' + EXAM_SOURCE_SUMMARY.identities + '<');
            expect(result.html()).not.toContain('Stored exam documents');
            finish(null);
            const html = await result.done;
            expect(html).toContain('Database comparison unavailable or incomplete');
            expect(html).not.toContain('Stored exam documents');
        } finally { finish(null); }
    });

    it('distinguishes live catalogue counts and protected canonical records without raw stored values', async () => {
        const source = EXAM_SOURCE_ROWS[0]!;
        mocks.review.mockResolvedValue(compareExamSources([{
            _id: source.expectedExamId, slug: source.slug, name: 'Private stored name', status:'archived', isDeleted:false,
        }], []));
        const html = await renderStream(await Page({searchParams:Promise.resolve({check:'1',state:'review'})})).done;
        expect(html).toContain('Stored exam documents');
        expect(html).toContain('Canonical review needed');
        expect(html).toContain('/admin/exams/' + source.expectedExamId);
        expect(html).not.toContain('Private stored name');
    });
    it('does not link a protected deleted record to an unavailable CRUD form', async () => {
        const source = EXAM_SOURCE_ROWS[0]!;
        mocks.review.mockResolvedValue(compareExamSources([{
            _id: source.expectedExamId, slug: source.slug, status: 'archived', isDeleted: true,
        }], []));
        const html = await renderStream(await Page({searchParams:Promise.resolve({check:'1',state:'review'})})).done;
        expect(html).toContain('Protected deleted record');
        expect(html).not.toContain('/admin/exams/' + source.expectedExamId);
    });
});
