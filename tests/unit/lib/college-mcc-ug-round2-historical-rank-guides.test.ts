import {expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import crosswalk from '../../../data/verified/college-mcc-ug-round2-historical-guide-crosswalk.json';
import prior from '../../../data/verified/college-mcc-ug-historical-guide-crosswalk.json';
import {getCollegeMccUgRound2HistoricalRankGuide,validateCollegeMccUgRound2Crosswalk} from '@/lib/college-mcc-ug-round2-historical-rank-guides';
import {getCollegeMccHistoricalRankGuide} from '@/lib/college-mcc-historical-rank-guides';
import {parseMccUgR2Filters,queryMccUgR2Rows} from '@/lib/mcc-neetug-round2-ranks';
const identity=(r:typeof crosswalk.rows[number])=>({_id:'public-college',slug:r.slug,name:r.name,cityName:r.city,stateName:r.state,ownership:r.ownership,contact:{website:r.website},dataSourceNote:r.exactSourceMarker,status:'published',isDeleted:false});

it('pins separate Round 2 identity and final-result bytes, with 10 groups and 22 allotments across three exact scopes',()=>{
    const m=validateCollegeMccUgRound2Crosswalk(crosswalk);
    const sha=(url:URL)=>createHash('sha256').update(readFileSync(url)).digest('hex');
    expect(sha(new URL('../../../data/verified/college-mcc-ug-historical-guide-crosswalk.json',import.meta.url))).toBe(m.round1CrosswalkBytesSha256);
    expect(sha(new URL('../../../data/verified/mcc-neetug-2026-round2-ranks.json',import.meta.url))).toBe(m.round2ManifestBytesSha256);
    expect(m.matrixSourceSha256).toBe('84efe5908eb08c8d602fd378b53ed4a0956ccdb9cf57644e06dfe0b68c1c3e61');
    const counts:number[][]=[];
    for(const r of m.rows){
        const c=identity(r),g=getCollegeMccUgRound2HistoricalRankGuide(c)!;
        expect(g.round).toBe(2);
        const r1=getCollegeMccHistoricalRankGuide(c)!;
        expect(r1.round).toBe(1);
        expect(g.institutionLabel).not.toBe(r1.institutionLabel);
        for(const s of g.scopes){
            const u=new URL(s.href,'https://local.invalid');
            expect(u.pathname).toBe('/neet-ug-mcc-round2-historical-ranks');
            expect([...u.searchParams.keys()].sort()).toEqual(['institution','programme','quota']);
            const f=parseMccUgR2Filters(Object.fromEntries(u.searchParams));
            expect(f.institution).toBe(g.institutionLabel);expect(f.programme).toBe(g.programme);expect(f.quota).toBe(s.quota);
            const res=queryMccUgR2Rows(f);
            expect(res.total).toBe(s.groups);
            expect(res.rows.every(v=>v.institution===g.institutionLabel&&v.programme===g.programme&&v.quota===s.quota)).toBe(true);
            counts.push([s.groups,s.fresh,s.upgraded]);
        }
    }
    expect(counts).toEqual([[2,0,2],[5,5,2],[3,11,2]]);
});
it('AIIMS Delhi contains exclusively literal OBC PwD and Open PwD observations, not ordinary category or eligibility',()=>{
    const r=crosswalk.rows[0]!,g=getCollegeMccUgRound2HistoricalRankGuide(identity(r))!,s=g.scopes[0]!;
    expect(s.pwdOnly).toBe(true);expect(s.allottedCategories).toEqual(['OBC PwD','Open PwD']);
    for(const category of ['Open','OBC','SC','ST','EWS'])expect(queryMccUgR2Rows(parseMccUgR2Filters({institution:g.institutionLabel,programme:g.programme,quota:s.quota,category})).total).toBe(0);
    const wrong=parseMccUgR2Filters({institution:prior.rows[0]!.institutionLabel,programme:g.programme,quota:s.quota});
    expect(wrong.invalid).toBe(true);expect(()=>queryMccUgR2Rows(wrong)).toThrow();
});
it('rejects source/hash/page/label mutations and wrong canonical identity; independent existing Round 1 remains exact',()=>{
    const mutations=[(v:typeof crosswalk)=>{v.rows[0]!.institutionLabel=prior.rows[0]!.institutionLabel;},(v:typeof crosswalk)=>{v.rows[0]!.scopes[0]!.matrixPage=1;},(v:typeof crosswalk)=>{v.rows[1]!.issuerInstituteCode='200449';},(v:typeof crosswalk)=>{v.rows[0]!.scopes[0]!.allottedCategories=['Open'];}];
    for(const mutate of mutations){const v=structuredClone(crosswalk);mutate(v);expect(()=>validateCollegeMccUgRound2Crosswalk(v)).toThrow();}
    for(const r of crosswalk.rows){const c=identity(r);for(const p of [{slug:c.slug+'-other'},{name:c.name+' other'},{cityName:'Other'},{stateName:'Other'},{ownership:'Private'},{contact:{website:'https://example.org'}},{dataSourceNote:'demo '+c.dataSourceNote},{dataSourceNote:''},{status:'draft'},{isDeleted:true},{_id:null}])expect(getCollegeMccUgRound2HistoricalRankGuide({...c,...p})).toBeNull();}
});
