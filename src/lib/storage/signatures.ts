import 'server-only';
import type { MediaFormat } from './policy';

const starts = (bytes: Buffer, signature: number[]) => bytes.length >= signature.length && signature.every((value, index) => bytes[index] === value);

/** Validate OOXML packaging without inflating attacker-controlled ZIP entries. */
function officeZipMatches(bytes: Buffer, expectedEntry: string): boolean {
    if (bytes.length < 22 || !starts(bytes, [0x50, 0x4b, 0x03, 0x04])) return false;
    let end = -1;
    for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65_557); offset--) {
        if (bytes.readUInt32LE(offset) === 0x06054b50 && offset + 22 + bytes.readUInt16LE(offset + 20) === bytes.length) {
            end = offset;
            break;
        }
    }
    if (end < 0 || bytes.readUInt16LE(end + 4) !== 0 || bytes.readUInt16LE(end + 6) !== 0) return false;
    const entries = bytes.readUInt16LE(end + 10);
    const size = bytes.readUInt32LE(end + 12);
    let cursor = bytes.readUInt32LE(end + 16);
    if (!entries || entries > 5_000 || entries !== bytes.readUInt16LE(end + 8) || cursor + size !== end) return false;
    const names = new Set<string>();
    for (let index = 0; index < entries; index++) {
        if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50) return false;
        const flags = bytes.readUInt16LE(cursor + 8);
        const compressed = bytes.readUInt32LE(cursor + 20);
        const nameLength = bytes.readUInt16LE(cursor + 28);
        const extra = bytes.readUInt16LE(cursor + 30);
        const comment = bytes.readUInt16LE(cursor + 32);
        const local = bytes.readUInt32LE(cursor + 42);
        const next = cursor + 46 + nameLength + extra + comment;
        if (!nameLength || next > end || (flags & 1) || local + 30 > cursor || bytes.readUInt32LE(local) !== 0x04034b50) return false;
        const name = bytes.toString('utf8', cursor + 46, cursor + 46 + nameLength);
        const localNameLength = bytes.readUInt16LE(local + 26);
        const localExtra = bytes.readUInt16LE(local + 28);
        if (local + 30 + localNameLength + localExtra + compressed > cursor
            || bytes.toString('utf8', local + 30, local + 30 + localNameLength) !== name
            || name.startsWith('/') || name.includes('\\') || name.split('/').includes('..')
            || /vbaProject\.bin$/i.test(name)) return false;
        names.add(name);
        cursor = next;
    }
    return cursor === end && names.has('[Content_Types].xml') && names.has(expectedEntry);
}

const validDimensions = (width: number, height: number) => width > 0 && height > 0 && width <= 16000 && height <= 16000 && width * height <= 40_000_000;

function jpegDimensionsValid(bytes: Buffer): boolean {
    let offset = 2;
    while (offset + 3 < bytes.length) {
        if (bytes[offset++] !== 0xff) return false;
        while (offset < bytes.length && bytes[offset] === 0xff) offset++;
        if (offset + 2 > bytes.length) return false;
        const marker = bytes[offset++];
        if (marker === 0xda || marker === 0xd9) return false;
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
        if (offset + 2 > bytes.length) return false;
        const size = bytes.readUInt16BE(offset);
        if (size < 2 || offset + size > bytes.length) return false;
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
            return size >= 8 && validDimensions(bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3));
        }
        offset += size;
    }
    return false;
}

function webpDimensionsValid(bytes: Buffer): boolean {
    const format = bytes.toString('ascii', 12, 16);
    if (format === 'VP8X' && bytes.length >= 30) {
        return validDimensions(bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1);
    }
    if (format === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
        const dimensions = bytes.readUInt32LE(21);
        return validDimensions((dimensions & 0x3fff) + 1, ((dimensions >>> 14) & 0x3fff) + 1);
    }
    if (format === 'VP8 ' && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
        return validDimensions(bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff);
    }
    return false;
}

function avifDimensionsValid(bytes: Buffer): boolean {
    let cursor = 0;
    let found = false;
    while ((cursor = bytes.indexOf('ispe', cursor, 'ascii')) !== -1) {
        if (cursor >= 4 && cursor + 16 <= bytes.length && bytes.readUInt32BE(cursor - 4) === 20 && bytes.readUInt32BE(cursor + 4) === 0) {
            if (!validDimensions(bytes.readUInt32BE(cursor + 8), bytes.readUInt32BE(cursor + 12))) return false;
            found = true;
        }
        cursor += 4;
    }
    return found;
}

/** File-format signatures and bounded package checks. This is not malware scanning. */
export function matchesMediaSignature(bytes: Buffer, format: MediaFormat): boolean {
    if (!bytes.length) return false;
    switch (format.extension) {
        case 'jpg': return bytes.length >= 5 && starts(bytes, [0xff, 0xd8, 0xff]) && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9 && jpegDimensionsValid(bytes);
        case 'png': return bytes.length >= 45 && starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
            && bytes.readUInt32BE(8) === 13 && bytes.toString('ascii', 12, 16) === 'IHDR'
            && validDimensions(bytes.readUInt32BE(16), bytes.readUInt32BE(20))
            && bytes.toString('ascii', bytes.length - 8, bytes.length - 4) === 'IEND';
        case 'webp': return bytes.length >= 20 && bytes.toString('ascii', 0, 4) === 'RIFF'
            && bytes.readUInt32LE(4) + 8 === bytes.length && bytes.toString('ascii', 8, 12) === 'WEBP'
            && webpDimensionsValid(bytes);
        case 'avif': {
            if (bytes.length < 16 || bytes.toString('ascii', 4, 8) !== 'ftyp') return false;
            const size = bytes.readUInt32BE(0);
            if (size < 16 || size > bytes.length || size > 256) return false;
            if (['avif', 'avis'].includes(bytes.toString('ascii', 8, 12))) return avifDimensionsValid(bytes);
            for (let offset = 16; offset + 4 <= size; offset += 4) if (['avif', 'avis'].includes(bytes.toString('ascii', offset, offset + 4))) return avifDimensionsValid(bytes);
            return false;
        }
        case 'pdf': return bytes.length > 12 && bytes.toString('ascii', 0, 5) === '%PDF-'
            && bytes.toString('latin1', Math.max(0, bytes.length - 1024)).includes('%%EOF');
        case 'doc': case 'xls': return bytes.length >= 512 && starts(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) && bytes.readUInt16LE(28) === 0xfffe;
        case 'docx': return officeZipMatches(bytes, 'word/document.xml');
        case 'xlsx': return officeZipMatches(bytes, 'xl/workbook.xml');
        case 'csv':
            try {
                const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
                return !!text.trim() && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text);
            } catch { return false; }
        default: return false;
    }
}
