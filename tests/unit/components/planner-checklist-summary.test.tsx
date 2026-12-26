// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlannerChecklistSummary } from '@/components/planner/planner-checklist-summary';
import { createPlan, type PlanItem } from '@/lib/admission-planner';
import { downloadPlannerChecklistSummary } from '@/lib/planner-checklist-summary';

vi.mock('@/lib/planner-checklist-summary', async importOriginal => ({
    ...await importOriginal<typeof import('@/lib/planner-checklist-summary')>(),
    downloadPlannerChecklistSummary: vi.fn(),
}));

const a: PlanItem = { ...createPlan({ college: 'College A', programme: 'B.Tech', targetDate: '2031-01-02' }, 'a'), status: 'offered' };
const b = createPlan({ college: 'College B', programme: '', targetDate: '' }, 'b');
const preview = () => screen.getByRole('button', { name: 'Preview checklist copy' });
const download = () => screen.getByRole('button', { name: 'Download reviewed checklist (.txt)' });
const text = () => screen.getByLabelText('Exact file preview (read-only)') as HTMLTextAreaElement;

beforeEach(() => vi.clearAllMocks());

describe('explicit printable checklist copy', () => {
    it('previews selected plan only and downloads precisely the reviewed content after click', () => {
        const fetchSpy = vi.spyOn(globalThis, 'fetch');
        try {
            render(<PlannerChecklistSummary items={[a,b]} getLatest={() => [a,b]} />);
            expect(preview()).toBeDisabled();
            fireEvent.click(screen.getByRole('checkbox', { name: 'College A — B.Tech' }));
            fireEvent.click(preview());
            expect(text().value).not.toContain('College B');
            expect(text().value).not.toContain('2031-01-02');
            expect(text().value).not.toContain('Offer received');
            expect(downloadPlannerChecklistSummary).not.toHaveBeenCalled();
            fireEvent.click(screen.getByRole('checkbox', { name: 'Include my personal target dates' }));
            expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
            fireEvent.click(preview());
            expect(text().value).toContain('2031-01-02');
            fireEvent.click(screen.getByRole('checkbox', { name: 'Include my self-recorded application status' }));
            fireEvent.click(preview());
            expect(text().value).toContain('Offer received');
            const reviewed = text().value;
            fireEvent.click(download());
            expect(downloadPlannerChecklistSummary).toHaveBeenCalledExactlyOnceWith(reviewed);
            expect(fetchSpy).not.toHaveBeenCalled();
        } finally { fetchSpy.mockRestore(); }
    });

    it('refuses stale download before storage event, requires fresh explicit preview', () => {
        let latest = [a,b];
        render(<PlannerChecklistSummary items={[a,b]} getLatest={() => latest} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'College A — B.Tech' }));
        fireEvent.click(preview());
        latest = [{ ...a, completed: ['documents'] }, b];
        fireEvent.click(download());
        expect(downloadPlannerChecklistSummary).not.toHaveBeenCalled();
        expect(screen.getByRole('alert')).toHaveTextContent('details changed');
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('prunes removed selection and does not inherit it on reappearance', () => {
        const view = render(<PlannerChecklistSummary items={[a,b]} getLatest={() => [a,b]} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'College A — B.Tech' }));
        fireEvent.click(preview());
        view.rerender(<PlannerChecklistSummary items={[b]} getLatest={() => [b]} />);
        expect(screen.getByRole('alert')).toHaveTextContent('removed');
        view.rerender(<PlannerChecklistSummary items={[a,b]} getLatest={() => [a,b]} />);
        expect(screen.getByRole('checkbox', { name: 'College A — B.Tech' })).not.toBeChecked();
        expect(preview()).toBeDisabled();
    });

    it('keeps reviewed text available when local download fails', () => {
        vi.mocked(downloadPlannerChecklistSummary).mockImplementationOnce(() => { throw new Error('blocked'); });
        render(<PlannerChecklistSummary items={[a]} getLatest={() => [a]} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'College A — B.Tech' }));
        fireEvent.click(preview());
        const reviewed = text().value;
        fireEvent.click(download());
        expect(screen.getByRole('alert')).toHaveTextContent('select and copy the preview');
        expect(text().value).toEqual(reviewed);
    });
});
