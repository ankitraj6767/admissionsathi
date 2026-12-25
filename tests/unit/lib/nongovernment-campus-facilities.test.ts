import {describe,it,expect} from 'vitest';
import manifest from '../../../data/verified/nongovernment-campus-facilities-1.json';
import catalogue from '../../../data/verified/official-nongovernment-institution-identities-1.json';
import {getCampusFacilityFallback} from '@/lib/campus-facility-evidence';
import {getNongovernmentCampusFacility,validateNongovernmentCampusFacilities} from '@/lib/nongovernment-campus-facilities';

function profile(row=manifest.institutions[0]!) {
    const id=catalogue.institutions.find(i=>i.sourceId===row.sourceId)!;
    return {name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
        contact:{website:row.officialWebsite},facilities:[] as string[],hostelAvailable:false,
        dataSourceNote:'Official institution identity ('+row.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('private and deemed institution facilities',()=>{
    it('validates 15 exact distinct issuer campuses and source descriptions without ranks',()=>{
        const rows=validateNongovernmentCampusFacilities(manifest);
        expect(rows).toHaveLength(15);
        expect(rows.flatMap(r=>r.items)).toHaveLength(15);
        expect(rows.filter(r=>r.ownership==='Deemed')).toHaveLength(2);
        for(const row of rows) {
            expect(getCampusFacilityFallback(profile(row))).toEqual(row);
            expect(row).not.toHaveProperty('rankingSource');
            expect(row.items.every(i=>i.reviewedOn==='2026-12-26')).toBe(true);
        }
    });
    it('rejects changed ownership, identity, marker, domain/path, status and deletion',()=>{
        const p=profile();
        for(const invalid of [
            {...p,ownership:'Government'},{...p,ownership:'Deemed'},{...p,ownership:undefined},
            {...p,name:p.name+' Campus'},{...p,cityName:'Chennai'},{...p,stateName:'Tamil Nadu'},
            {...p,status:'draft'},{...p,isDeleted:true},{...p,isDeleted:undefined},
            {...p,contact:{website:'http://krea.edu.in/'}},{...p,contact:{website:'https://krea.edu.in.evil.example/'}},
            {...p,contact:{website:'https://library.krea.edu.in/'}},{...p,contact:{website:'https://krea.edu.in/other'}},
            {...p,dataSourceNote:p.dataSourceNote+' appended'},{...p,dataSourceNote:'Demo data '+p.dataSourceNote},
        ]) {
            expect(getNongovernmentCampusFacility(invalid)).toBeNull();
            expect(getCampusFacilityFallback(invalid)).toBeNull();
        }
    });
    it('preserves administrator facilities and hostel evidence including zero fee',()=>{
        const p=profile(manifest.institutions.find(r=>r.sourceId.includes('azim-premji'))!);
        expect(getCampusFacilityFallback(p)?.items[0]?.kind).toBe('residence');
        for(const edited of [{...p,facilities:['Editor recorded facility']},{...p,hostelAvailable:true},
            {...p,hostelFeeRange:{min:0}},{...p,hostelFeeRange:{max:300}}]) {
            const before=structuredClone(edited);
            expect(getCampusFacilityFallback(edited)).toBeNull();
            expect(edited).toEqual(before);
        }
    });
    it('names the historical and department or campus-specific scopes without expanding them',()=>{
        expect(manifest.institutions.find(r=>r.sourceId.includes('flame'))?.campusScope).toContain('August 2025');
        expect(manifest.institutions.find(r=>r.sourceId.includes('sikkim-manipal'))?.campusScope).toContain('not Majitar');
        expect(manifest.institutions.find(r=>r.sourceId.includes('martin-luther'))?.campusScope).toContain('Nongrah');
        expect(manifest.institutions.find(r=>r.sourceId.includes('vignan'))?.campusScope).toContain('department scope only');
    });
    it('rejects source tampering, invented capacity, ownership edits and duplicated identities',()=>{
        for(const mutate of [(d:typeof manifest)=>{d.institutions[0]!.items[0]!.sourceUrl='https://unknown.example/';},
            (d:typeof manifest)=>{Object.assign(d.institutions[0]!.items[0]!,{capacity:100});},
            (d:typeof manifest)=>{d.institutions[0]!.ownership='Government';},
            (d:typeof manifest)=>{d.institutions[1]=structuredClone(d.institutions[0]!);}]) {
            const d=structuredClone(manifest);mutate(d);expect(()=>validateNongovernmentCampusFacilities(d)).toThrow();
        }
    });
});
