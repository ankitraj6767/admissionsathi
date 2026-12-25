import { describe, expect, it } from 'vitest';
import { getCampusFacilityFallback, validateRankNeutralCampusFacilities } from '@/lib/campus-facility-evidence';
import manifest from '../../../data/verified/rank-neutral-campus-facilities-1.json';
import first from '../../../data/verified/official-institution-identities-1.json';
import second from '../../../data/verified/official-institution-identities-2.json';
const ids=[...first.institutions,...second.institutions];
function profile(row=manifest.institutions[0]!) {
    const id=ids.find(i=>i.sourceId===row.sourceId)!;
    return {name:row.institutionName,cityName:row.city,stateName:row.state,status:'published',isDeleted:false,
        contact:{website:row.officialWebsite},facilities:[],hostelAvailable:false,
        dataSourceNote:'Official institution identity ('+row.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('official rank-neutral campus source fallback',()=>{
    it('matches 15 precise campus identities with 44 scope-limited source descriptions',()=>{
        const rows=validateRankNeutralCampusFacilities(manifest);
        expect(rows).toHaveLength(15);
        expect(rows.flatMap(r=>r.items)).toHaveLength(44);
        for(const r of rows){
            expect(getCampusFacilityFallback(profile(r))).toEqual(r);
            expect(r).not.toHaveProperty('rankingSource');
            expect(r.items.every(i=>i.reviewedOn==='2026-12-26')).toBe(true);
        }
    });
    it('rejects all ambiguous, edited, or inactive identities',()=>{
        const p=profile();
        for(const bad of [{...p,name:p.name+' Other'},{...p,cityName:'Yupia'},{...p,stateName:'Elsewhere'},
            {...p,status:'draft'},{...p,isDeleted:true},{...p,isDeleted:undefined},
            {...p,contact:{website:'https://www.nitap.ac.in.evil.example/'}},
            {...p,contact:{website:'https://www.nitap.ac.in/other'}},{...p,contact:{website:'http://www.nitap.ac.in/'}},
            {...p,dataSourceNote:p.dataSourceNote+' modified'},{...p,dataSourceNote:'Demo data '+p.dataSourceNote},
            {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Campus?')}])expect(getCampusFacilityFallback(bad)).toBeNull();
    });
    it('does not override recorded admin facilities or residential data',()=>{
        const p=profile();
        expect(getCampusFacilityFallback({...p,facilities:['Admin facility']})).toBeNull();
        for(const edited of [{...p,hostelAvailable:true},{...p,hostelFeeRange:{min:0}},{...p,hostelFeeRange:{max:100}}]){
            const before=structuredClone(edited),r=getCampusFacilityFallback(edited);
            expect(r?.items.some(i=>i.kind==='residence')).toBe(false);
            expect(edited).toEqual(before);
        }
    });
    it('retains historical and exact campus scope instead of implying availability',()=>{
        const rows=validateRankNeutralCampusFacilities(manifest);
        expect(rows.find(r=>r.sourceId==='issuer-nit-manipur')?.campusScope).toContain('not Takyel');
        expect(rows.find(r=>r.sourceId==='issuer-nit-sikkim')?.campusScope).toContain('not the proposed Khamdong');
        expect(rows.find(r=>r.sourceId==='issuer-central-university-odisha')?.items.some(i=>i.detail.includes('2025–26'))).toBe(true);
    });
    it('fails on altered evidence or unapproved URLs',()=>{
        const altered=structuredClone(manifest);
        altered.institutions[0]!.items[0]!.sourceUrl='https://example.com/';
        expect(()=>validateRankNeutralCampusFacilities(altered)).toThrow();
        expect(()=>validateRankNeutralCampusFacilities({...manifest,extra:1})).toThrow();
    });
});
