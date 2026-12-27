import {expect,it} from 'vitest';
import crosswalk from '../../../data/verified/college-mcc-pg-historical-guide-crosswalk.json';
import nirf1 from '../../../data/verified/nirf-2025-cohort.json';
import nirf2 from '../../../data/verified/nirf-2025-cohort-2.json';
import issuer from '../../../data/verified/official-institution-identities-1.json';
import {getCollegeMccPgHistoricalRankGuide} from '@/lib/college-mcc-pg-historical-rank-guides';
import {parseMccPgFilters,queryMccPgRows,mccPgHref,MCC_PG_SOURCE_INDEX,MCC_PG_SOURCE_SHA256} from '@/lib/mcc-neetpg-round1-ranks';
import {parseMccPgR2Filters,queryMccPgR2Rows,mccPgR2Href,MCC_PG_R2_INDEX,MCC_PG_R2_SOURCE_SHA256} from '@/lib/mcc-neetpg-round2-ranks';

type CrosswalkRow=typeof crosswalk.rows[number];
const identity=(row:CrosswalkRow)=>({_id:'public',slug:row.slug,name:row.name,cityName:row.city,stateName:row.state,ownership:row.ownership,contact:{website:row.website},dataSourceNote:row.exactSourceMarker,status:'published',isDeleted:false});
const search=(href:string)=>Object.fromEntries(new URL(href,'https://example.invalid').searchParams);

it('pins three reviewed exact identities, exact programme and quota in each independent final round',async()=>{
    expect(crosswalk.round1).toEqual({sourceIndex:MCC_PG_SOURCE_INDEX,sourceSha256:MCC_PG_SOURCE_SHA256});
    expect(crosswalk.round2).toEqual({sourceIndex:MCC_PG_R2_INDEX,sourceSha256:MCC_PG_R2_SOURCE_SHA256});
    expect(crosswalk.rows.map(row=>[row.sourceId,row.issuerInstituteCode,row.programme])).toEqual([
        ['IR-N-U-0523','700366','M.D. Paediatrics'],
        ['IR-D-N-33','700376','M.D. Radio-Diagnosis /Radiology'],
        ['issuer-rims-imphal','700331','M.D. General Medicine'],
    ]);
    for(const row of crosswalk.rows){
        if(row.sourceKind==='issuer'){
            const item=issuer.institutions.find(candidate=>candidate.sourceId===row.sourceId)!;
            expect(item).toMatchObject({name:row.name,city:row.city,state:row.state,ownership:row.ownership,website:row.website});
            expect(row.exactSourceMarker).toBe('Official institution identity ('+row.sourceId+'): '+item.governmentSource+'. Campus: '+item.locationSource+'. Rank and other metrics not verified.');
        }else{
            const item=[...nirf1.institutions,...nirf2.institutions].find(candidate=>candidate.sourceId===row.sourceId)!;
            expect(item).toMatchObject({name:row.name,city:row.city,state:row.state,ownership:row.ownership,website:row.website});
            expect(row.exactSourceMarker).toBe('('+row.sourceId+'): '+item.rankingSource+'.');
        }
        const guide=(await getCollegeMccPgHistoricalRankGuide(identity(row)))!;
        expect(guide).toMatchObject({year:2026,programme:row.programme,quota:'All India',issuerInstituteCode:row.issuerInstituteCode,matrixSource:row.matrixSource});
        expect(guide.rounds).toHaveLength(2);
        for(const round of guide.rounds){
            const params=search(round.href);
            const label=round.round===1?row.round1InstitutionLabel:row.round2InstitutionLabel;
            expect(params).toEqual({quota:'All India',programme:row.programme,institution:label});
            expect(round.institutionLabel).toBe(label);
            expect(round.href.startsWith(round.round===1?'/neet-pg-mcc-historical-ranks?':'/neet-pg-mcc-round2-historical-ranks?')).toBe(true);
            const result=round.round===1?queryMccPgRows(parseMccPgFilters(params)):queryMccPgR2Rows(parseMccPgR2Filters(params));
            expect(result.total).toBe(round.groups);
            expect(result.rows).toHaveLength(round.groups);
            expect(result.rows.every(r=>r.quota==='All India'&&r.programme===row.programme&&r.institution===label)).toBe(true);
        }
    }
    expect(await Promise.all(crosswalk.rows.map(async row=>(await getCollegeMccPgHistoricalRankGuide(identity(row)))!.rounds.map(round=>round.groups)))).toEqual([[5,4],[4,1],[4,4]]);
});
it('withholds all links on slug/campus/name/website/source/ownership/status/deletion mismatch',async()=>{
    for(const row of crosswalk.rows){
        const college=identity(row);
        for(const patch of [{slug:row.slug+'-elsewhere'},{name:row.name+' campus'},{cityName:'Other city'},{stateName:'Other state'},{ownership:'Private'},{contact:{website:'https://example.invalid'}},{dataSourceNote:''},{dataSourceNote:'demo '+college.dataSourceNote},{status:'draft'},{isDeleted:true},{_id:null}]){
            expect(await getCollegeMccPgHistoricalRankGuide({...college,...patch})).toBeNull();
        }
    }
});
it('fails closed for empty, approximate, repeated or oversized exact labels, and preserves full labels on pagination',()=>{
    for(const row of crosswalk.rows){
        const l1=row.round1InstitutionLabel,l2=row.round2InstitutionLabel;
        for(const label of ['',l1.slice(0,30),l1.toLowerCase(),l1+' ',[l1,l1],'x'.repeat(513)]){
            const filters=parseMccPgFilters({institution:label});expect(filters.invalid).toBe(true);expect(()=>queryMccPgRows(filters)).toThrow();
        }
        for(const label of ['',l2.slice(0,20),l2.toLowerCase(),l2+' ',[l2,l2],'x'.repeat(513)]){
            const filters=parseMccPgR2Filters({institution:label});expect(filters.invalid).toBe(true);expect(()=>queryMccPgR2Rows(filters)).toThrow();
        }
        const filters1=parseMccPgFilters({institution:l1,programme:row.programme,quota:'All India'});
        const filters2=parseMccPgR2Filters({institution:l2,programme:row.programme,quota:'All India'});
        expect(search(mccPgHref(filters1,2))).toMatchObject({institution:l1,page:'2'});
        expect(search(mccPgR2Href(filters2,2))).toMatchObject({institution:l2,page:'2'});
        expect(queryMccPgRows(parseMccPgFilters({institution:l1,q:'UNRELATED'})).total).toBe(0);
        expect(queryMccPgR2Rows(parseMccPgR2Filters({institution:l2,q:'UNRELATED'})).total).toBe(0);
    }
});
