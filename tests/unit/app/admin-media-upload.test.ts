import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/admin/upload/route';
const mock = vi.hoisted(() => ({ actor: vi.fn(), rate: vi.fn(), upload: vi.fn(), register: vi.fn(), audit: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mock.actor }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mock.rate }));
vi.mock('@/lib/storage', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), uploadFile: mock.upload }));
vi.mock('@/services/media.service', () => ({ registerUploadedAsset: mock.register }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mock.audit }));
const url = 'https://admissionsathi.test/api/admin/upload';
const file = () => new File(['value'], 'sample.csv', { type: 'text/csv' });
function request(publicFile = true, origin = 'https://admissionsathi.test') {
    const body = new FormData(); body.append('file', file());
    if (publicFile) body.append('visibility', 'public');
    return new NextRequest(url, { method: 'POST', body, headers: { origin } });
}
beforeEach(() => {
    mock.actor.mockResolvedValue({ id: 'actor', roles: ['content_manager'], permissions: ['media.manage'] });
    mock.rate.mockResolvedValue({ success: true });
    mock.upload.mockResolvedValue({ url:'/uploads/sample-unique.csv', fileName:'sample-unique.csv', provider:'local', mimeType:'text/csv', sizeBytes:5 });
    mock.register.mockResolvedValue({ _id:'asset', url:'/uploads/sample-unique.csv', fileName:'sample-unique.csv', kind:'document', sizeBytes:5 });
});
describe('admin upload route', () => {
    it('rejects cross-origin or read-only staff before touching storage', async () => {
        expect((await POST(request(true,'https://evil.test'))).status).toBe(403);
        expect(mock.actor).not.toHaveBeenCalled();
        mock.actor.mockResolvedValueOnce({id:'reader',roles:['analyst'],permissions:['media.read']});
        expect((await POST(request())).status).toBe(403);
        expect(mock.upload).not.toHaveBeenCalled();
    });
    it('requires public acknowledgement and registers validated, authorized upload', async () => {
        expect((await POST(request(false))).status).toBe(400);
        expect(mock.upload).not.toHaveBeenCalled();
        const result = await POST(request());
        expect(result.status).toBe(200);
        expect(await result.json()).toMatchObject({ asset:{ id:'asset' } });
        expect(mock.upload).toHaveBeenCalledOnce();
        expect(mock.register).toHaveBeenCalledWith(expect.objectContaining({ originalName:'sample.csv', fileName:'sample-unique.csv', folder:'/', kind:'document', uploadedBy:'actor' }));
        expect(mock.audit).toHaveBeenCalledOnce();
    });
});
