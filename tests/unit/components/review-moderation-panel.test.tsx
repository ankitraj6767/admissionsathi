// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ moderate: vi.fn(), refresh: vi.fn() }));
vi.mock('@/actions/review.actions', () => ({ moderateReviewAction: mock.moderate }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mock.refresh }) }));
import { ReviewModerationPanel } from '@/components/admin/review-moderation-panel';
describe('dedicated moderation form', () => {
    it('allows guarded moderation only; hiding cannot retain featured status', async () => {
        const user = userEvent.setup();
        mock.moderate.mockResolvedValue({ ok: true, data: { id: 'fixture' } });
        render(<ReviewModerationPanel id="fixture" status="approved" note="Prior note" featured />);
        const status = screen.getByRole('combobox', { name: /moderation status/i });
        const feature = screen.getByLabelText('Feature this approved review');
        expect(feature).toBeChecked();
        await user.selectOptions(status, 'hidden');
        expect(feature).toBeDisabled();
        expect(feature).not.toBeChecked();
        await user.click(screen.getByRole('button', { name: /save moderation decision/i }));
        expect(mock.moderate).toHaveBeenCalledWith({ id: 'fixture', moderationStatus: 'hidden', moderationNote: 'Prior note', isFeatured: false });
        expect(mock.refresh).toHaveBeenCalled();
        expect(screen.queryByLabelText('Author name')).toBeNull();
        expect(screen.queryByLabelText('Overall rating')).toBeNull();
    });
    it('can approve and feature, displays server failure without refreshing', async () => {
        const user = userEvent.setup();
        mock.moderate.mockResolvedValue({ ok: false, error: 'Review changed. Reload.' });
        render(<ReviewModerationPanel id="fixture" status="pending" />);
        const feature = screen.getByLabelText('Feature this approved review');
        expect(feature).toBeDisabled();
        await user.selectOptions(screen.getByRole('combobox', { name: /moderation status/i }), 'approved');
        await user.click(feature);
        await user.click(screen.getByRole('button', { name: /save moderation decision/i }));
        expect(mock.moderate).toHaveBeenCalledWith({ id: 'fixture', moderationStatus: 'approved', moderationNote: '', isFeatured: true });
        expect(await screen.findByRole('alert')).toHaveTextContent('Review changed. Reload.');
        expect(mock.refresh).not.toHaveBeenCalled();
    });
});
