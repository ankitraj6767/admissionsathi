import { describe, expect, it } from 'vitest';
import { resolveMediaFormat, normalizeMediaFolder, safeLibraryMediaUrl, MAX_IMAGE_BYTES } from '@/lib/storage/policy';
import { matchesMediaSignature } from '@/lib/storage/signatures';
import { validateUpload } from '@/lib/storage';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXkAAAAASUVORK5CYII=', 'base64');
function format(name: string, mime = '') { return resolveMediaFormat(name, mime)!; }

function zipDirectoryFixture(names: string[]): Buffer {
    const locals: Buffer[] = [], directory: Buffer[] = [];
    let offset = 0;
    for (const name of names) {
        const text = Buffer.from(name);
        const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(text.length, 26);
        const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(text.length, 28); central.writeUInt32LE(offset, 42);
        locals.push(local, text); directory.push(central, text);
        offset += local.length + text.length;
    }
    const directoryBytes = Buffer.concat(directory);
    const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(names.length, 8); end.writeUInt16LE(names.length, 10);
    end.writeUInt32LE(directoryBytes.length, 12); end.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, directoryBytes, end]);
}

describe('public media validation', () => {
    it('accepts canonical raster extension and type only when content matches', () => {
        expect(format('image.JPEG', 'image/jpeg')).toEqual({ extension: 'jpg', mimeType: 'image/jpeg', kind: 'image' });
        expect(matchesMediaSignature(png, format('image.png', 'image/png'))).toBe(true);
        expect(matchesMediaSignature(Buffer.from('<script>alert(1)</script>'), format('image.png', 'image/png'))).toBe(false);
        expect(matchesMediaSignature(png, format('image.jpg', 'image/jpeg'))).toBe(false);
        const huge = Buffer.from(png);
        huge.writeUInt32BE(50000, 16);
        expect(matchesMediaSignature(huge, format('image.png'))).toBe(false);
    });
    it.each(['attack.html', 'attack.svg', '../image.png', 'folder\\image.png', 'bad.png\u0000', 'bad.js'])('rejects unsafe/untrusted original filename %#', (name) => {
        expect(resolveMediaFormat(name, 'image/png')).toBeNull();
    });
    it('rejects mismatched claimed MIME and oversized/empty files', () => {
        expect(resolveMediaFormat('image.jpg', 'image/png')).toBeNull();
        expect(validateUpload({ name: 'image.png', type: 'image/png', size: MAX_IMAGE_BYTES + 1 })).toContain('5 MB');
        expect(validateUpload({ name: 'image.png', type: 'image/png', size: 0 })).toContain('non-empty');
        expect(format('report.csv', 'application/vnd.ms-excel').mimeType).toBe('text/csv');
    });
    it('validates bounded JPEG dimensions from a frame header', () => {
        const jpg = Buffer.from([0xff,0xd8,0xff,0xc0,0x00,0x08,0x08,0x00,0x10,0x00,0x10,0x01,0xff,0xd9]);
        expect(matchesMediaSignature(jpg, format('image.jpg'))).toBe(true);
        expect(matchesMediaSignature(Buffer.from([0xff,0xd8,0xff,0xd9]), format('image.jpg'))).toBe(false);
    });
    it('checks public document signatures and rejects binary data disguised as CSV', () => {
        expect(matchesMediaSignature(Buffer.from('%PDF-1.7\nbody\n%%EOF'),format('notice.pdf'))).toBe(true);
        expect(matchesMediaSignature(Buffer.from('%PDF-fake'),format('notice.pdf'))).toBe(false);
        expect(matchesMediaSignature(Buffer.from('column,value\nA,1\n'),format('table.csv'))).toBe(true);
        expect(matchesMediaSignature(Buffer.from([0,0xff,0,0]),format('table.csv'))).toBe(false);
        expect(matchesMediaSignature(Buffer.from('PK\u0003\u0004anything'),format('notice.docx'))).toBe(false);
    });
    it('distinguishes OOXML document and spreadsheet package entries and rejects VBA packages', () => {
        const doc = zipDirectoryFixture(['[Content_Types].xml', 'word/document.xml']);
        const sheet = zipDirectoryFixture(['[Content_Types].xml', 'xl/workbook.xml']);
        expect(matchesMediaSignature(doc, format('file.docx'))).toBe(true);
        expect(matchesMediaSignature(doc, format('file.xlsx'))).toBe(false);
        expect(matchesMediaSignature(sheet, format('file.xlsx'))).toBe(true);
        const macro = zipDirectoryFixture(['[Content_Types].xml', 'word/document.xml', 'word/vbaProject.bin']);
        expect(matchesMediaSignature(macro, format('file.docx'))).toBe(false);
    });
    it('normalizes a safe folder while blocking dot traversal, absolute and Windows separators', () => {
        expect(normalizeMediaFolder('college/logos/')).toBe('/college/logos');
        expect(normalizeMediaFolder('/')).toBe('/');
        for (const value of ['../bad','a/../../bad','a\\..\\bad','//remote','C:\\temp','a/%2e%2e','a//b']) expect(normalizeMediaFolder(value)).toBeNull();
    });
    it('only presents safe known public storage links and suppresses legacy active payloads', () => {
        expect(safeLibraryMediaUrl('/uploads/logos/picture.png')).toBe('/uploads/logos/picture.png');
        expect(safeLibraryMediaUrl('https://res.cloudinary.com/example/image/upload/asset.jpg')).toContain('res.cloudinary.com');
        for(const value of ['javascript:alert(1)', '/uploads/evil.html','/uploads/../secret.png','/uploads/%2e%2e/foo.png','https://evil.example/file.png','https://res.cloudinary.com/a/raw/upload/script.svg','https://user:pass@res.cloudinary.com/a.png']) {
            expect(safeLibraryMediaUrl(value)).toBeNull();
        }
    });
});
