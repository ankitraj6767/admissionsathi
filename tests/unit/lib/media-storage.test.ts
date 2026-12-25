import { beforeEach, describe, expect, it, vi } from 'vitest';
import { uploadFile } from '@/lib/storage';
const mock = vi.hoisted(() => ({ mkdir: vi.fn(), realpath: vi.fn(), write: vi.fn() }));
vi.mock('node:fs/promises', () => ({ mkdir: mock.mkdir, realpath: mock.realpath, writeFile: mock.write }));
const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXkAAAAASUVORK5CYII=', 'base64');
beforeEach(() => { mock.realpath.mockImplementation(async (value: string) => value); });

describe('storage adapter safety before disk access', () => {
    it('never writes spoofed, scripted or traversal uploads', async () => {
        await expect(uploadFile(new File(['<html>script</html>'], 'spoof.png', { type: 'image/png' }))).rejects.toMatchObject({ status: 400 });
        await expect(uploadFile(new File([bytes], 'payload.html', { type: 'image/png' }))).rejects.toMatchObject({ status: 400 });
        await expect(uploadFile(new File([bytes], 'real.png', { type: 'image/png' }), '../outside')).rejects.toMatchObject({ status: 400 });
        expect(mock.write).not.toHaveBeenCalled();
        expect(mock.mkdir).not.toHaveBeenCalled();
    });
    it('uses canonical non-overwriting storage filename and checked folder', async () => {
        const file = new File([bytes], 'Original.PNG', { type: 'image/png' });
        const result = await uploadFile(file, '/college/logos');
        expect(result.fileName).toMatch(/^original-[a-f0-9]{24}\.png$/);
        expect(result.url).toBe('/uploads/college/logos/' + result.fileName);
        expect(mock.write).toHaveBeenCalledWith(expect.stringContaining('uploads/college/logos/' + result.fileName), expect.any(Buffer), { flag:'wx' });
    });
    it('refuses symbolic link containment escapes before writing the file', async () => {
        mock.realpath.mockImplementation(async (value: string) => value.endsWith('/unsafe') ? '/outside' : value);
        await expect(uploadFile(new File([bytes], 'real.png', { type: 'image/png' }), '/unsafe')).rejects.toMatchObject({ status: 400 });
        expect(mock.write).not.toHaveBeenCalled();
    });
});
