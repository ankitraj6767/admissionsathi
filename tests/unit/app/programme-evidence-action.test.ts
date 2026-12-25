import { describe, expect, it, vi } from 'vitest';
import { updateProgrammeEvidenceAction } from '@/actions/admin/programme-evidence.actions';
import { AuthorizationError, type SessionActor } from '@/lib/auth/rbac';
import { requirePermission } from '@/lib/auth/session';
import { updateProgrammeEvidence, type ProgrammeEvidenceRow } from '@/services/admin/programme-evidence.service';
import { recordAudit } from '@/services/audit.service';
import { revalidatePath } from 'next/cache';

vi.mock('@/lib/auth/session', () => ({ requirePermission: vi.fn() }));
vi.mock('@/services/admin/programme-evidence.service', () => ({ updateProgrammeEvidence: vi.fn() }));
vi.mock('@/services/audit.service', () => ({ recordAudit: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/revalidate', () => ({ invalidateTags: vi.fn() }));

const actor: SessionActor = {
    id: '0123456789abcdef01234567', name: 'Editor', email: 'editor@example.invalid',
    roles: ['college_manager'], permissions: ['college.read', 'college.update'],
};

const before: ProgrammeEvidenceRow = {
    id: '0123456789abcdef01234567', courseName: 'Programme', collegeName: 'Institute', collegeSlug: 'institute',
    level: 'UG', durationLabel: '4 years', studyMode: 'unknown', admissionStatus: 'unknown',
    status: 'active', updatedAt: '2026-12-24T12:00:00.000Z',
};
const after: ProgrammeEvidenceRow = { ...before, admissionStatus: 'closed', updatedAt: '2026-12-25T12:00:00.000Z' };

describe('programme evidence server action', () => {
    it('requires college-update permission before invoking any write', async () => {
        vi.mocked(requirePermission).mockRejectedValueOnce(new AuthorizationError());
        const result = await updateProgrammeEvidenceAction({ forged: true });
        expect(result).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(requirePermission).toHaveBeenCalledWith('college.update');
        expect(updateProgrammeEvidence).not.toHaveBeenCalled();
        expect(recordAudit).not.toHaveBeenCalled();
    });

    it('audits the guarded update and only revalidates admin route paths', async () => {
        vi.mocked(requirePermission).mockResolvedValueOnce(actor);
        vi.mocked(updateProgrammeEvidence).mockResolvedValueOnce({ previous: before, updated: after });
        const result = await updateProgrammeEvidenceAction({ example: true });
        expect(result).toMatchObject({ ok: true, data: { id: after.id, updatedAt: after.updatedAt } });
        expect(updateProgrammeEvidence).toHaveBeenCalledWith(actor, { example: true });
        expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({
            actor, action: 'CollegeCourse.evidence.update', entityId: after.id,
            previousValues: expect.objectContaining({ admissionStatus: 'unknown' }),
            newValues: expect.objectContaining({ admissionStatus: 'closed' }),
        }));
        expect(vi.mocked(revalidatePath).mock.calls.every(([path]) => path.startsWith('/admin/'))).toBe(true);
    });
});
