import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildLeadCsvExport, csvCell } from '@/services/admin/lead-admin.service';
import { leadExportFilterSchema } from '@/schemas/lead.schema';
import type { SessionActor } from '@/lib/auth/rbac';

const mock = vi.hoisted(() => ({ read: vi.fn(), audit: vi.fn() }));
vi.mock('@/db/repositories/lead.repository', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()), listLeadsForExport: mock.read,
}));
vi.mock('@/services/audit.service', () => ({ recordAudit: vi.fn(), recordRequiredAudit: mock.audit }));
const actor: SessionActor = { id: '6a647bb04a9a6303e5d22078', name: 'Staff', email: 'staff@example.invalid', roles: ['lead_manager'], permissions: ['lead.read', 'lead.export'] };
const lead = { reference: 'AS2026001', name: 'Test Student', phone: '9876500000', email: 'student@example.invalid', source: 'admin_manual', status: 'new', priority: 'medium', createdAt: new Date('2026-12-25T00:00:00Z'), consent: { ipHash: 'secret-hash' } };

beforeEach(() => {
    mock.read.mockResolvedValue([lead]);
    mock.audit.mockResolvedValue(undefined);
});

describe('private lead export', () => {
    it('requires both permissions before reading and never exports to a student account', async () => {
        await expect(buildLeadCsvExport({}, { ...actor, permissions: ['lead.export'] })).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(buildLeadCsvExport({}, { ...actor, roles: ['student'] })).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(mock.read).not.toHaveBeenCalled();
    });
    it('returns exact count, never exports the consent hash or records the private search text in audit', async () => {
        const result = await buildLeadCsvExport({ q: lead.email }, actor);
        expect(result.count).toBe(1);
        expect(result.csv).toContain(lead.email);
        expect(result.csv).not.toContain('secret-hash');
        expect(mock.read).toHaveBeenCalledWith({ q: lead.email }, 5001);
        expect(mock.audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'lead.export', newValues: expect.objectContaining({ count: 1, filters: expect.objectContaining({ hasSearch: true }) }) }));
        expect(JSON.stringify(mock.audit.mock.calls)).not.toContain(lead.email);
    });
    it('does not silently return a partial export', async () => {
        mock.read.mockResolvedValue(Array(5001).fill(lead));
        await expect(buildLeadCsvExport({}, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(mock.audit).not.toHaveBeenCalled();
    });
    it('fails closed on a read or mandatory audit failure', async () => {
        mock.read.mockRejectedValueOnce(new Error('private-db-error'));
        await expect(buildLeadCsvExport({}, actor)).rejects.toThrow('Private lead export read failed.');
        expect(mock.audit).not.toHaveBeenCalled();
        mock.audit.mockRejectedValueOnce(new Error('audit unavailable'));
        await expect(buildLeadCsvExport({}, actor)).rejects.toThrow('audit unavailable');
    });
    it('returns a genuine empty export with an accurate audit', async () => {
        mock.read.mockResolvedValue([]);
        const result = await buildLeadCsvExport({}, actor);
        expect(result.count).toBe(0);
        expect(mock.audit).toHaveBeenCalledOnce();
    });
    it.each(['=1+1', '  =1+1', '\t@SUM(A1)', '\n+1', '＝1+1', '\u0001-1'])('guards dangerous formula prefix %#', (value) => {
        expect(csvCell(value).startsWith('"\'')).toBe(true);
    });
    it('escapes quotes without changing safe content', () => {
        expect(csvCell('Hello "World"')).toBe('"Hello ""World"""');
    });
    it('validates date/counsellor filters and strips irrelevant pagination', () => {
        expect(leadExportFilterSchema.safeParse({ from: '2026-02-30' }).success).toBe(false);
        expect(leadExportFilterSchema.safeParse({ from: '2026-12-25', to: '2026-12-24' }).success).toBe(false);
        expect(leadExportFilterSchema.safeParse({ assignedTo: 'not-id' }).success).toBe(false);
        expect(leadExportFilterSchema.parse({ from: '2026-12-24', page: 2 })).toEqual({ from: '2026-12-24' });
    });
});
