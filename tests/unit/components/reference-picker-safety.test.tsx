// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
const mocks = vi.hoisted(() => ({ ref: vi.fn(), save: vi.fn(), create: vi.fn(), preview: vi.fn() }));
vi.mock('@/services/admin/crud.service', () => ({ getReferenceOptions: mocks.ref }));
vi.mock('@/actions/admin/crud.actions', () => ({ updateResourceAction: mocks.save, createResourceAction: mocks.create, deleteResourceAction: vi.fn() }));
vi.mock('@/actions/admin/publication-preflight.actions', () => ({ previewPublicationAction: mocks.preview }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
import { ResourceFormLoader } from '@/components/admin/resource-form-loader';
import { ResourceForm } from '@/components/admin/resource-form';
import { AdminResourceReadonly } from '@/components/admin/admin-resource-readonly';
import type { AdminResource } from '@/config/admin-resources';
const id = '507f1f77bcf86cd799439011', other = '507f1f77bcf86cd799439012';
const actor = { id, roles: ['super_admin'], name: 'Fixture', email: 'fixture@example.invalid', permissions: ['ranking.manage'] };
const minimal: Pick<AdminResource, 'key' | 'label' | 'labelSingular' | 'fields' | 'titleField' | 'slugField'> = {
    key: 'news', label: 'News', labelSingular: 'News', titleField: 'title',
    fields: [{ name: 'title', label: 'Title', type: 'text' }, { name: 'targetExam', label: 'Target exam', type: 'reference', refModel: 'Exam', refLabelField: 'shortName' }],
};
beforeEach(() => { mocks.save.mockResolvedValue({ ok: true, data: { id } }); mocks.ref.mockResolvedValue([{ label: 'Visible target', value: other }]); });
describe('reference picker initial and client boundary', () => {
    it('does not enumerate target or ship denied current ID, and allowed actor retains actual authorized options', async () => {
        const resource = ADMIN_RESOURCES.rankings;
        const hidden = await ResourceFormLoader({ actor, resource, mode: 'edit', docId: id, initialValues: { college: other, collegeName: 'Hidden target name' }, canDelete: false });
        expect(mocks.ref).not.toHaveBeenCalled();
        expect(hidden.props).toMatchObject({ lockedReferenceFields: ['college'], referenceOptions: {}, initialValues: {} });
        expect(JSON.stringify(hidden.props)).not.toContain(other);
        expect(JSON.stringify(hidden.props)).not.toContain('Hidden target name');
        const allowed = { ...actor, permissions: [...actor.permissions, 'college.read'] };
        const shown = await ResourceFormLoader({ actor: allowed, resource, mode: 'edit', docId: id, initialValues: { college: other }, canDelete: false });
        expect(mocks.ref).toHaveBeenCalledWith(allowed, 'College', 'name');
        expect(shown.props).toMatchObject({ lockedReferenceFields: [], initialValues: { college: other }, referenceOptions: { college: [{ label: 'Visible target', value: other }] } });
    });
    it('readonly relationship does not reveal locked target ID/name', () => {
        render(<AdminResourceReadonly resource={ADMIN_RESOURCES.rankings} doc={{ college: other, collegeName: 'Hidden target name' }} lockedReferenceFields={['college']} />);
        expect(screen.getByText('Restricted relationship')).toBeInTheDocument();
        expect(screen.queryByText('Hidden target name')).toBeNull();
        expect(screen.queryByText(other)).toBeNull();
    });
    it('locked edit sends no reference field, even if a malicious old prop carried it', async () => {
        render(<ResourceForm resource={minimal} mode="edit" docId={id} initialValues={{ title: 'Fixture', targetExam: other }} referenceOptions={{ targetExam: [{ label: 'Hidden target name', value: other }] }} lockedReferenceFields={['targetExam']} canDelete={false} />);
        expect(screen.queryByText('Hidden target name')).toBeNull();
        expect(screen.getByText(/existing value will be preserved/i)).toBeInTheDocument();
        await userEvent.setup().click(screen.getByRole('button', { name: /save changes/i }));
        expect(mocks.save.mock.calls[0][2]).not.toHaveProperty('targetExam');
    });
    it('current stored authorized ID outside list is preserved and only explicit clear or change is submitted', async () => {
        const user = userEvent.setup();
        render(<ResourceForm resource={minimal} mode="edit" docId={id} initialValues={{ title: 'Fixture', targetExam: id }} referenceOptions={{ targetExam: [{ label: 'Other exam', value: other }] }} canDelete={false} />);
        const select = screen.getByLabelText('Target exam');
        expect(select).toHaveValue(id);
        expect(screen.getByText('Current linked record (not listed)')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /save changes/i }));
        expect(mocks.save.mock.calls[0][2]).not.toHaveProperty('targetExam');
        await user.selectOptions(select, '');
        await user.click(screen.getByRole('button', { name: /save changes/i }));
        expect(mocks.save.mock.calls[1][2]).toMatchObject({ targetExam: '' });
        await user.selectOptions(select, other);
        await user.click(screen.getByRole('button', { name: /save changes/i }));
        expect(mocks.save.mock.calls[2][2]).toMatchObject({ targetExam: other });
    });
    it('blocks create when a required reference is denied', () => {
        const resource = { ...minimal, fields: minimal.fields.map(field => field.type === 'reference' ? { ...field, required: true } : field) };
        render(<ResourceForm resource={resource} mode="create" initialValues={{}} referenceOptions={{}} lockedReferenceFields={['targetExam']} canDelete={false} />);
        expect(screen.getByRole('button', { name: /^create news$/i })).toBeDisabled();
        expect(mocks.create).not.toHaveBeenCalled();
    });
});
