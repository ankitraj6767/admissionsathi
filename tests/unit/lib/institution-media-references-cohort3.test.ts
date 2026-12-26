import { describe,expect,it } from 'vitest';
import manifest from '../../../data/verified/institution-media-references-3.json';
import first from '../../../data/verified/institution-media-references-1.json';
import second from '../../../data/verified/institution-media-references-2.json';
import { getInstitutionMediaReferencesCohort3,institutionMediaCohort3ReviewedOn,validateInstitutionMediaReferencesCohort3 } from '@/lib/institution-media-references-cohort3';
const profile=(row:typeof manifest.rows[number])=>({_id:'reviewed',name:row.institutionName,cityName:row.city,stateName:row.state,
    ownership:row.ownership,status:'published',isDeleted:false,contact:{website:row.officialWebsite},
    dataSourceNote:'Identity reviewed; NIRF 2025 ('+row.sourceId+'): '+row.rankingSource+'. Other profile metrics unverified.'});

describe('cohort 3 official media links without copied assets',()=>{
    it('validates thirty additional exact institutions and 39 links, no photo previews or binaries',()=>{
        const data=validateInstitutionMediaReferencesCohort3(manifest);
        expect(institutionMediaCohort3ReviewedOn).toBe('2026-12-26');
        expect(data.rows).toHaveLength(30);
        expect(data.rows.flatMap(r=>r.media)).toHaveLength(39);
        expect(data.rows.flatMap(r=>r.media).filter(m=>m.kind==='official-video-link')).toHaveLength(1);
        expect(data.rows.every(r=>r.photoState==='not-available'&&r.photos.length===0&&r.missingPhotoNote)).toBe(true);
        const earlier=new Set([...first.rows,...second.rows].map(r=>r.sourceId));
        expect(data.rows.every(r=>!earlier.has(r.sourceId))).toBe(true);
        for(const row of manifest.rows)expect(getInstitutionMediaReferencesCohort3(profile(row))?.sourceId).toBe(row.sourceId);
    });
    it('allows only the exact source-pinned published identity, not a demo or similar name',()=>{
        const r=manifest.rows[0]!,p=profile(r);
        for(const changed of [
            {...p,name:'Other National Law University'},{...p,cityName:'Different campus'},{...p,stateName:'Different state'},
            {...p,ownership:'Different ownership'},{...p,contact:{website:'https://fake.example/'}},
            {...p,status:'draft'},{...p,isDeleted:true},{...p,_id:''},{...p,dataSourceNote:p.dataSourceNote+' Demo data.'},
            {...p,dataSourceNote:p.dataSourceNote.replace(r.rankingSource,r.rankingSource+'/spoof')},{...p,dataSourceNote:'No source evidence'},
        ])expect(getInstitutionMediaReferencesCohort3(changed)).toBeNull();
    });
    it('rejects arbitrary domains, tracking or access queries, copied images, fake videos/proof and duplicate rows',()=>{
        const edits=[
            (x:typeof manifest)=>{x.rows[0]!.media[0]!.sourceUrl='https://nluo.ac.in.evil.example/gallery/';},
            (x:typeof manifest)=>{x.rows[0]!.media[0]!.sourceUrl='https://nluo.ac.in/gallery/?token=secret';},
            (x:typeof manifest)=>{x.rows[0]!.media[0]!.sourceUrl='https://nluo.ac.in/campus.jpg';},
            (x:typeof manifest)=>{Object.assign(x.rows[0]!,{photoState:'local-preview',photos:[{src:'/fake.jpg'}]});},
            (x:typeof manifest)=>{const v=x.rows.flatMap(r=>r.media).find(m=>m.kind==='official-video-link')!;v.sourceUrl+='&autoplay=1';},
            (x:typeof manifest)=>{const v=x.rows.flatMap(r=>r.media).find(m=>m.kind==='official-video-link')!;Object.assign(v,{issuerProofUrl:'https://niftem.ac.in/unverified'});},
            (x:typeof manifest)=>{x.rows[1]=x.rows[0]!;},
        ];
        for(const edit of edits){const copy=structuredClone(manifest);edit(copy);expect(()=>validateInstitutionMediaReferencesCohort3(copy)).toThrow();}
    });
});
