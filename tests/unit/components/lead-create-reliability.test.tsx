// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ create: vi.fn(), push: vi.fn() }));
vi.mock('@/actions/admin/lead.actions', () => ({ createLeadAction: mock.create }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mock.push }) }));
import { LeadCreateForm } from '@/components/admin/lead-create-form';
const fixture = { counsellors: [], states: [], canAssign: false };
async function enterDraft() {
    const user = userEvent.setup();
    render(<LeadCreateForm {...fixture} />);
    await user.type(screen.getByLabelText(/student name/i), 'Synthetic student');
    await user.type(screen.getByLabelText(/phone/i), '1234567890');
    const save = screen.getByRole('button', { name: 'Create lead' });
    return { user, save, form: save.closest('form')! };
}
describe('manual lead creation reliability', () => {
    beforeEach(() => vi.resetAllMocks());
    it('blocks rapid submit and replay after successful creation while navigation is delayed', async () => {
        let resolve!: (value: unknown) => void;
        mock.create.mockImplementation(() => new Promise(done => { resolve = done; }));
        const {form, save, user} = await enterDraft();
        act(() => { fireEvent.submit(form); fireEvent.submit(form); });
        expect(mock.create).toHaveBeenCalledTimes(1);
        expect(mock.create.mock.calls[0][0]).toEqual({ name:'Synthetic student', phone:'1234567890', email:'', courseInterest:'', stateId:'', source:'admin_manual', priority:'medium', message:'' });
        expect(save).toBeDisabled();
        expect(screen.getByRole('button', {name:'Cancel'})).toBeDisabled();
        await act(async () => resolve({ ok:true, data:{leadId:'new-id',reference:'SYNTH-1'} }));
        expect(screen.getByRole('status')).toHaveTextContent('SYNTH-1 created');
        fireEvent.submit(form);
        expect(mock.create).toHaveBeenCalledTimes(1);
        expect(mock.push).toHaveBeenCalledWith('/admin/leads/new-id');
        await user.click(screen.getByRole('button',{name:'Open created lead'}));
        expect(mock.create).toHaveBeenCalledTimes(1);
    });
    it.each(['transport','internal','unspecified'])('blocks uncertain %s outcome and preserves draft until explicit lead review', async kind => {
        if (kind === 'transport') mock.create.mockRejectedValue(new Error('response lost'));
        else mock.create.mockResolvedValue({ok:false,error:'Unknown failure',...(kind === 'internal' ? {code:'INTERNAL'} : {})});
        const {form, save, user} = await enterDraft();
        await user.click(save);
        expect(await screen.findByRole('alert')).toHaveTextContent('may already exist');
        expect(save).toBeDisabled();
        expect(screen.getByLabelText(/student name/i)).toHaveValue('Synthetic student');
        fireEvent.submit(form);
        expect(mock.create).toHaveBeenCalledTimes(1);
        const confirm = vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
        const review = screen.getByRole('button',{name:'Review existing leads'});
        await user.click(review);
        expect(mock.push).not.toHaveBeenCalled();
        expect(save).toBeDisabled();
        await user.click(review);
        expect(mock.push).toHaveBeenCalledWith('/admin/leads');
        expect(mock.create).toHaveBeenCalledTimes(1);
        confirm.mockRestore();
    });
    it('preserves typed validation error and corrected retry', async () => {
        mock.create.mockResolvedValueOnce({ok:false,code:'VALIDATION',error:'Correct phone',fieldErrors:{phone:['Invalid phone']}})
            .mockResolvedValueOnce({ok:true,data:{leadId:'new-id',reference:'SYNTH-1'}});
        const {save,user} = await enterDraft();
        await user.click(save);
        expect(await screen.findByText('Correct phone')).toHaveAttribute('role','alert');
        expect(save).toBeEnabled();
        await user.click(save);
        expect(mock.create).toHaveBeenCalledTimes(2);
    });
});
