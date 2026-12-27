import {expect,it} from 'vitest';
import crosswalk from '../../../data/verified/college-mcc-ug-historical-guide-crosswalk.json';
import medicalRoutes from '../../../data/verified/medical-admission-routes-2026-27.json';
import nirf1 from '../../../data/verified/nirf-2025-cohort.json';
import nirf2 from '../../../data/verified/nirf-2025-cohort-2.json';
import {getCollegeMccHistoricalRankGuide} from '@/lib/college-mcc-historical-rank-guides';
import {parseMccUgFilters,queryMccUgRows,mccUgHref,MCC_UG_SOURCE_INDEX,MCC_UG_SOURCE_SHA256} from '@/lib/mcc-neetug-round1-ranks';
const identity=(row:typeof crosswalk.rows[number])=>({_id:'public-college',slug:row.slug,name:row.name,cityName:row.city,stateName:row.state,ownership:row.ownership,contact:{website:row.website},dataSourceNote:row.exactSourceMarker,status:'published',isDeleted:false});

it('cross-checks the two exact published identities and separate MCC matrix routes, with only literal Round 1 result groups',()=>{
    expect(crosswalk.source).toBe(MCC_UG_SOURCE_INDEX);
    expect(crosswalk.sourceSha256).toBe(MCC_UG_SOURCE_SHA256);
    expect(crosswalk.rows.map(row=>[row.sourceId,row.slug,row.programme])).toEqual([
        ['IR-D-N-15','all-india-institute-of-medical-sciences-delhi-new-delhi','MBBS'],
        ['IR-N-C-28507','maulana-azad-institute-of-dental-sciences-delhi','BDS'],
    ]);
    const counts:number[]=[];
    for(const row of crosswalk.rows){
        const source=[...nirf1.institutions,...nirf2.institutions].find(item=>item.sourceId===row.sourceId)!;
        expect(source).toMatchObject({name:row.name,city:row.city,state:row.state,website:row.website,ownership:row.ownership});
        expect(row.exactSourceMarker).toBe('('+row.sourceId+'): '+source.rankingSource+'.');
        const guide=getCollegeMccHistoricalRankGuide(identity(row))!;
        expect(guide).toMatchObject({year:2026,round:1,institutionLabel:row.institutionLabel,programme:row.programme,issuerInstituteCode:row.issuerInstituteCode});
        for(const scope of row.scopes){
            const evidence=medicalRoutes.entries.find(item=>item.id===scope.medicalRouteId)!;
            expect(evidence).toMatchObject({nirfId:row.sourceId,institution:row.name,website:row.website,programme:row.programme,scope:scope.quota,source:scope.matrixSource,exam:'NEET UG',authority:'MCC central'});
            expect(evidence.reference).toContain(row.issuerInstituteCode);
            const scoped=guide.scopes.find(item=>item.quota===scope.quota)!;
            const url=new URL(scoped.href,'https://example.invalid');
            expect(url.pathname).toBe('/neet-ug-mcc-historical-ranks');
            expect(url.searchParams.get('institution')).toBe(row.institutionLabel);
            expect(url.searchParams.get('programme')).toBe(row.programme);
            expect(url.searchParams.get('quota')).toBe(scope.quota);
            expect(url.searchParams.has('category')).toBe(false);
            expect(url.searchParams.has('rank')).toBe(false);
            expect(url.searchParams.has('q')).toBe(false);
            const result=queryMccUgRows(parseMccUgFilters(Object.fromEntries(url.searchParams)));
            expect(result.total).toBe(scoped.groups);
            expect(result.rows.every(record=>record.institution===row.institutionLabel&&record.programme===row.programme&&record.quota===scope.quota)).toBe(true);
            counts.push(result.total);
        }
    }
    expect(counts).toEqual([9,5,6]);
});
it('withholds links for a mismatched slug, campus, source marker, demo, unpublished or soft-deleted identity',()=>{
    for(const row of crosswalk.rows){
        const college=identity(row);
        expect(getCollegeMccHistoricalRankGuide(college)).not.toBeNull();
        for(const patch of [{slug:college.slug+'-other'},{name:college.name+' other campus'},{cityName:'Other campus'},{stateName:'Other state'},{ownership:'Private'},{contact:{website:'https://other.example/'}},{dataSourceNote:''},{dataSourceNote:'demo '+college.dataSourceNote},{status:'draft'},{isDeleted:true},{_id:null}]){
            expect(getCollegeMccHistoricalRankGuide({...college,...patch})).toBeNull();
        }
    }
});
it('never broadens an exact full source label or repeated/malformed exact institution filter',()=>{
    const row=crosswalk.rows[1];
    expect(row.institutionLabel.length).toBeGreaterThan(80);
    const f=parseMccUgFilters({institution:row.institutionLabel,programme:'BDS',quota:'All India'});
    expect(f.invalid).toBe(false);
    expect(queryMccUgRows(f).total).toBe(5);
    const href=new URL(mccUgHref(f,2),'https://example.invalid');
    expect(href.searchParams.get('institution')).toBe(row.institutionLabel);
    expect(href.searchParams.get('page')).toBe('2');
    expect(queryMccUgRows(parseMccUgFilters({institution:row.institutionLabel,q:'AIIMS'})).total).toBe(0);
    for(const bad of ['',row.institutionLabel.slice(0,35),row.institutionLabel.toLowerCase(),row.institutionLabel+' ',[row.institutionLabel,row.institutionLabel],'x'.repeat(251)]){
        const invalid=parseMccUgFilters({institution:bad});
        expect(invalid.invalid).toBe(true);
        expect(()=>queryMccUgRows(invalid)).toThrow();
    }
});
