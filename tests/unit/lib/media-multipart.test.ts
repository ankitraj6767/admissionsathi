import { describe, expect, it } from 'vitest';
import { isSameOriginMediaUpload, parseMediaUpload, readBoundedMediaMultipart } from '@/lib/storage/multipart';

const form = () => {
    const data = new FormData();
    data.append('file', new File(['content'], 'file.csv', { type: 'text/csv' }));
    data.append('visibility', 'public');
    data.append('folder', 'notices/2026');
    data.append('tags', 'one,two,one');
    return data;
};
describe('bounded multipart media requests', () => {
    it('rejects large declared bodies before parsing', async () => {
        const request = new Request('https://example.test/api/admin/upload', { method: 'POST', body: 'x', headers: { 'content-type': 'multipart/form-data; boundary=x', 'content-length': '9000' } });
        await expect(readBoundedMediaMultipart(request, 10)).rejects.toMatchObject({ status: 413 });
    });
    it('enforces real streamed bytes even without a content length', async () => {
        const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(20)); controller.close(); } });
        const request = new Request('https://example.test/api/admin/upload', { method: 'POST', body: stream, duplex: 'half', headers: { 'content-type': 'multipart/form-data; boundary=x' } } as RequestInit & { duplex: 'half' });
        await expect(readBoundedMediaMultipart(request, 10)).rejects.toMatchObject({ status: 413 });
    });
    it('parses bounded public form and normalizes metadata', async () => {
        const request = new Request('https://example.test/api/admin/upload', { method: 'POST', body: form() });
        const result = parseMediaUpload(await readBoundedMediaMultipart(request, 4096));
        expect(result).toMatchObject({ folder: '/notices/2026', tags: ['one','two'] });
        expect(result.file.name).toBe('file.csv');
    });
    it('rejects absent public acknowledgement, duplicate fields and unsafe folders', () => {
        const missing = form(); missing.delete('visibility');
        expect(() => parseMediaUpload(missing)).toThrow(/publicly accessible/);
        const duplicate = form(); duplicate.append('folder', '/other');
        expect(() => parseMediaUpload(duplicate)).toThrow(/Invalid upload fields/);
        const traversal = form(); traversal.set('folder', '../private');
        expect(() => parseMediaUpload(traversal)).toThrow(/Invalid media folder/);
    });
    it('prevents attaching a document through an image-only picker', () => {
        const data = form(); data.set('expectedKind', 'image');
        expect(() => parseMediaUpload(data)).toThrow(/matching image or document/);
        data.set('expectedKind', 'document');
        expect(parseMediaUpload(data).file.name).toBe('file.csv');
    });
    it('refuses cross-origin cookie requests and accepts only same-origin evidence', () => {
        const url = 'https://admissionsathi.test/api/admin/upload';
        expect(isSameOriginMediaUpload(new Request(url,{headers:{origin:'https://evil.test'}}))).toBe(false);
        expect(isSameOriginMediaUpload(new Request(url))).toBe(false);
        expect(isSameOriginMediaUpload(new Request(url,{headers:{origin:'https://admissionsathi.test'}}))).toBe(true);
    });
});
