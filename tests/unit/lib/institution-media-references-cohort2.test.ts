import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/institution-media-references-2.json';
import prior from '../../../data/verified/institution-media-references-1.json';
import { getInstitutionMediaReferencesCohort2, institutionMediaCohort2ReviewedOn, validateInstitutionMediaReferencesCohort2 } from '@/lib/institution-media-references-cohort2';

const profile = (row:typeof manifest.rows[number]) => ({
    _id:'reviewed-institution',name:row.institutionName,cityName:row.city,stateName:row.state,
    ownership:row.ownership,status:'published',isDeleted:false,contact:{website:row.officialWebsite},
    dataSourceNote:'Identity reviewed; NIRF 2025 ('+row.sourceId+'): '+row.rankingSource+'. Other profile metrics unverified.',
});
/** Inspect only JPEG APP and COM metadata segments, not compressed pixel data.
 * Preserve the unchanged reviewed bytes and reject contacts in all text encodings. */
function metadataSegments(data:Buffer):Buffer[]{
    const rows:Buffer[]=[];
    let offset=2;
    while(offset+4<=data.length && data[offset]===0xff){
        while(offset<data.length && data[offset]===0xff)offset++;
        const marker=data[offset++]!;
        if(marker===0xda||marker===0xd9)break;
        if((marker>=0xd0&&marker<=0xd7)||marker===1)continue;
        const length=data.readUInt16BE(offset);
        expect(length).toBeGreaterThanOrEqual(2);
        expect(offset+length).toBeLessThanOrEqual(data.length);
        if((marker>=0xe0&&marker<=0xef)||marker===0xfe)rows.push(data.subarray(offset+2,offset+length));
        offset+=length;
    }
    return rows;
}
const embeddedContact = /[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}|(?:mailto:|tel:|whatsapp:)|(?:facebook|instagram|twitter|linkedin|flickr|500px|smugmug|tiktok)\.(?:com|net|org)\/|(?:\+\d[\d ().-]{8,}\d)|\b(?:CiEmailWork|CiTelWork|CiUrlWork|CreatorContactInfo)\b/i;

describe('cohort 2 reviewed exact campus media',()=>{
    it('keeps thirty distinct new identities, nine photos and 39 verified outgoing gallery/media references',()=>{
        const data=validateInstitutionMediaReferencesCohort2(manifest);
        expect(institutionMediaCohort2ReviewedOn).toBe('2026-12-26');
        expect(data.rows).toHaveLength(30);
        expect(data.rows.flatMap(r=>r.photos)).toHaveLength(9);
        expect(data.rows.flatMap(r=>r.media)).toHaveLength(39);
        expect(data.rows.flatMap(r=>r.media).filter(r=>r.kind==='official-video-link')).toHaveLength(2);
        const previous=new Set(prior.rows.map(r=>r.sourceId));
        expect(data.rows.every(r=>!previous.has(r.sourceId))).toBe(true);
        expect(data.rows.filter(r=>r.photoState==='not-available')).toHaveLength(21);
        expect(data.rows.filter(r=>r.photoState==='not-available').every(r=>r.photos.length===0&&!!r.missingPhotoNote)).toBe(true);
        for(const row of manifest.rows) expect(getInstitutionMediaReferencesCohort2(profile(row))?.sourceId).toBe(row.sourceId);
    });
    it('pins unchanged local thumbnail bytes under a separate namespace and scans hidden metadata for contact patterns',()=>{
        const photos=validateInstitutionMediaReferencesCohort2(manifest).rows.flatMap(r=>r.photos);
        const names=readdirSync(join(process.cwd(),'public/media/verified-campus-cohort2')).sort();
        expect(names).toEqual(photos.map(p=>p.preview.path.split('/').at(-1)).sort());
        expect(names).not.toContain('ir-m-s-8967.jpg');
        let total=0;
        for(const photo of photos){
            const bytes=readFileSync(join(process.cwd(),'public',photo.preview.path));
            expect(bytes.length).toBe(photo.preview.bytes);
            expect(bytes.subarray(0,3).toString('hex')).toBe('ffd8ff');
            expect(createHash('sha256').update(bytes).digest('hex')).toBe(photo.preview.sha256);
            expect(photo.preview.width).toBe(500);
            expect(photo.author).not.toMatch(embeddedContact);
            for(const segment of metadataSegments(bytes)){
                const swapped=Buffer.from(segment.subarray(0,segment.length-segment.length%2)).swap16();
                for(const value of [segment.toString('latin1'),segment.toString('utf8'),segment.toString('utf16le'),swapped.toString('utf16le')]){
                    expect(embeddedContact.test(value)).toBe(false);
                    expect(/(?<![\dA-Fa-f])[6-9]\d{9}(?![\dA-Fa-f])/.test(value)).toBe(false);
                }
            }
            total+=bytes.length;
        }
        expect(total).toBe(644707);
        expect(total).toBeLessThan(750000);
    });
    it('fails closed on wrong institution, altered source marker, draft, deleted, demo and spoofed website',()=>{
        const row=manifest.rows[0]!,p=profile(row);
        for(const bad of [{...p,name:'wrong college'},{...p,cityName:'wrong city'},{...p,stateName:'wrong state'},{...p,ownership:'Private'},
            {...p,contact:{website:'https://wrong.example'}},{...p,status:'draft'},{...p,isDeleted:true},{...p,dataSourceNote:p.dataSourceNote+' demo data.'},
            {...p,dataSourceNote:p.dataSourceNote.replace(row.rankingSource,row.rankingSource+'/spoof')},{...p,dataSourceNote:'no source'}]) {
            expect(getInstitutionMediaReferencesCohort2(bad)).toBeNull();
        }
    });
    it('rejects tampered source and license records, fake uploader, fake video proof and duplicate identities',()=>{
        const variants=[(x:typeof manifest)=>{ x.rows[1]!.photos[0]!.author='Unknown';},
            (x:typeof manifest)=>{x.rows[1]!.photos[0]!.preview.sha256='a'.repeat(64);},
            (x:typeof manifest)=>{x.rows[1]!.photos[0]!.sourceUrl='https://commons.wikimedia.org.evil.example/File.jpg';},
            (x:typeof manifest)=>{x.rows[1]!.photos[0]!.licenseUrl='https://invalid.example/license';},
            (x:typeof manifest)=>{x.rows[1]!.media[0]!.sourceUrl='https://iitg.ac.in.evil.example/';},
            (x:typeof manifest)=>{const link=x.rows.flatMap(r=>r.media).find(m=>m.kind==='official-video-link')!;Object.assign(link,{issuerProofUrl:'https://wrong.example/'});},
            (x:typeof manifest)=>{const link=x.rows.flatMap(r=>r.media).find(m=>m.kind==='official-video-link')!;link.sourceUrl+='&autoplay=1';},
            (x:typeof manifest)=>{x.rows[1]=x.rows[0]!;}];
        for(const mutate of variants){const copy=structuredClone(manifest);mutate(copy);expect(()=>validateInstitutionMediaReferencesCohort2(copy)).toThrow();}
    });
});
