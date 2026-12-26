import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';

// Inspect the metadata segments rather than reporting their actual contents.
// Embedded personal contact metadata must not enter a public repository.
function jpegMetadata(bytes) {
    const segments = [];
    assert.equal(bytes[0], 0xff);
    assert.equal(bytes[1], 0xd8);
    for (let p = 2; p + 3 < bytes.length;) {
        assert.equal(bytes[p], 0xff);
        while (p < bytes.length && bytes[p] === 0xff) p++;
        const marker = bytes[p++];
        if (marker === 0xda || marker === 0xd9) break;
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
        const len = bytes.readUInt16BE(p);
        assert.ok(len >= 2 && p + len <= bytes.length);
        if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) segments.push(bytes.subarray(p+2, p+len));
        p += len;
    }
    return Buffer.concat(segments).toString('latin1');
}
const contact = /[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}|mailto:|(?:facebook|instagram|linkedin|twitter|whatsapp)\.com|(?:phone|mobile|tel|contact)\s*[:=]\s*\+?[0-9][0-9\s().\-]{7,}/i;
test('published campus photo thumbnails exclude flagged private contact metadata', () => {
    for (const [folder,count] of [['verified-campus',26],['verified-campus-cohort2',9]]) {
        const directory=join(process.cwd(), 'public/media', folder);
        const files=readdirSync(directory).filter(name=>name.endsWith('.jpg'));
        assert.equal(files.length,count);
        assert.ok(!files.includes('ir-o-u-0500.jpg'));
        assert.ok(!files.includes('ir-m-s-8967.jpg'));
        for(const file of files)assert.ok(!contact.test(jpegMetadata(readFileSync(join(directory,file)))), 'Contact metadata detected in '+file);
    }
});
