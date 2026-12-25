// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock('@/actions/admin/lead.actions', () => ({ updateLeadWorkflowAction: mock.update }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
import { LeadWorkflowForm } from '@/components/admin/lead-workflow-form';

describe('lead workflow follow-up editor', () => {
    it('shows fixed IST and omits untouched timestamp, then sends explicit clear', async () => {
        mock.update.mockResolvedValue({ ok: true, data: { leadId: 'fixture', status: 'new' } });
        render(<LeadWorkflowForm lead={{ id: 'fixture', status: 'new', priority: 'medium', followUpAt: '2026-12-25T18:35:27.125Z' }} counsellors={[]} canAssign={false} />);
        const user = userEvent.setup();
        const input = screen.getByLabelText('Follow-up time (IST)');
        expect(input).toHaveValue('2026-12-26T00:05');
        await user.click(screen.getByRole('button', { name: /save/i }));
        expect(mock.update.mock.calls[0][0]).not.toHaveProperty('followUpAt');
        await user.clear(input);
        await user.click(screen.getByRole('button', { name: /save/i }));
        expect(mock.update.mock.calls[1][0]).toMatchObject({ followUpAt: '' });
    });
});
