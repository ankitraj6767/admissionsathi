import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/institution-media-references-1.json';
import { getInstitutionMediaReferences, institutionMediaReviewedOn, validateInstitutionMediaReferences } from '@/lib/institution-media-references';

const profile = (row: typeof manifest.rows[number]) => ({
    _id: 'reviewed-institution', name: row.institutionName, cityName: row.city,
    stateName: row.state, ownership: row.ownership, status: 'published', isDeleted: false,
    contact: {website: row.officialWebsite},
    dataSourceNote: 'Identity and ownership reviewed; NIRF 2025 (' + row.sourceId + '): ' + row.rankingSource + '. Other profile metrics not verified.',
});
describe('source-reviewed campus media references', () => {
    it('preserves 30 exact institutional identities, 26 local licensed images and 40 source links', () => {
        const data = validateInstitutionMediaReferences(manifest);
        expect(institutionMediaReviewedOn).toBe('2026-12-26');
        expect(data.rows).toHaveLength(30);
        expect(data.rows.flatMap(row=>row.photos)).toHaveLength(26);
        expect(data.rows.flatMap(row=>row.media)).toHaveLength(40);
        expect(data.rows.flatMap(row=>row.media).filter(row=>row.kind==='official-video-link')).toHaveLength(4);
        for(const row of manifest.rows) expect(getInstitutionMediaReferences(profile(row))?.sourceId).toBe(row.sourceId);
    });
    it('does not treat an institutional logo, unverified image or missing photo as campus photography', () => {
        const data=validateInstitutionMediaReferences(manifest);
        const missing=data.rows.filter(row=>row.photoState==='not-available');
        expect(missing.map(row=>row.sourceId).sort()).toEqual(['IR-D-N-33','IR-D-U-0079','IR-L-C-19328','IR-O-U-0500']);
        expect(missing.every(row=>row.photos.length===0&&!!row.missingPhotoNote&&row.media.length>0)).toBe(true);
        const sls=missing.find(row=>row.sourceId==='IR-L-C-19328')!;
        expect(sls.missingPhotoNote).toContain('logo, not a campus photograph');
    });
    it('ships only exact unchanged reviewed thumbnails with pinned sizes and SHA-256', () => {
        const data=validateInstitutionMediaReferences(manifest);
        const photos = data.rows.flatMap(row=>row.photos);
        const filenames = readdirSync(join(process.cwd(),'public/media/verified-campus')).sort();
        expect(filenames).toEqual(photos.map(photo=>photo.preview.path.split('/').at(-1)).sort());
        let total=0;
        for(const photo of photos) {
            const data = readFileSync(join(process.cwd(),'public',photo.preview.path));
            expect(data.length).toBe(photo.preview.bytes);
            expect(data.subarray(0,3).toString('hex')).toBe('ffd8ff');
            expect(createHash('sha256').update(data).digest('hex')).toBe(photo.preview.sha256);
            expect(photo.preview.width).toBe(500);
            expect(photo.author).not.toBe('');
            expect(photo.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
            expect(photo.licenseUrl || photo.license).toBeTruthy();
            total += data.length;
        }
        expect(total).toBeLessThan(2_000_000);
    });
    it('rejects wrong identity, replaced official website, stale/unpublished, demo and forged ranking marker', () => {
        const r=manifest.rows[0]!;
        const p=profile(r);
        for(const bad of [
            {...p,name:'Other institution'}, {...p,cityName:'Other city'}, {...p,stateName:'Other state'},
            {...p,ownership:'Private'}, {...p,contact:{website:'https://fake.example/'}}, {...p,isDeleted:true},
            {...p,status:'draft'}, {...p,_id:''}, {...p,dataSourceNote:p.dataSourceNote+' Demo data.'},
            {...p,dataSourceNote:'Unreviewed source.'}, {...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'/spoof')},
        ]) expect(getInstitutionMediaReferences(bad)).toBeNull();
    });
    it('rejects unreviewed authorship, byte changes, unsafe official hyperlinks, fake video proof and duplicate records', () => {
        const variants=[
            (x: typeof manifest) => {x.rows[0]!.photos[0]!.author='Unknown';},
            (x: typeof manifest) => {x.rows[0]!.photos[0]!.licenseUrl='https://outside.example/license';},
            (x: typeof manifest) => {x.rows[0]!.photos[0]!.preview.sha256='f'.repeat(64);},
            (x: typeof manifest) => {x.rows[0]!.photos[0]!.sourceUrl='https://commons.wikimedia.org.evil.example/wiki/File:fake.jpg';},
            (x: typeof manifest) => {x.rows[0]!.media[0]!.sourceUrl='https://iitm.ac.in.evil.example/';},
            (x: typeof manifest) => {x.rows[0]!.media[0]!.sourceUrl='https://heritage.iitm.ac.in/?token=secret';},
            (x: typeof manifest) => {Object.assign(x.rows[0]!.media[2]!,{issuerProofUrl:'https://iitm.ac.in/unreviewed'});},
            (x: typeof manifest) => {x.rows[0]!.media[2]!.sourceUrl='https://www.youtube.com/watch?v=abcdefghijk&autoplay=1';},
            (x: typeof manifest) => {x.rows[1]=x.rows[0]!;},
        ];
        for(const change of variants) {
            const copy=structuredClone(manifest);
            change(copy);
            expect(()=>validateInstitutionMediaReferences(copy)).toThrow();
        }
    });
});
