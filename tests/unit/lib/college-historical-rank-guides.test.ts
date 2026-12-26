import {describe,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import crosswalk from '../../../data/verified/college-josaa-historical-guide-crosswalk.json';
import membership from '../../../data/verified/josaa-2026-btech-programme-membership.json';
import {validateJoSaaBTechMembership} from '@/lib/josaa-btech-programme-membership';
import {josaaCutoffRows} from '@/lib/josaa-cutoff-data';
import {josaaNitData} from '@/lib/josaa-nit-ranks';
import {josaaIiitGftiData} from '@/lib/josaa-iiit-gfti-ranks';
import {getCollegeHistoricalRankGuide} from '@/lib/college-historical-rank-guides';

const identity=(row:typeof crosswalk.rows[number])=>({_id:'public-college',name:row.name,cityName:row.city,stateName:row.state,ownership:row.ownership,contact:{website:row.officialWebsite},dataSourceNote:row.exactSourceMarker,status:'published',isDeleted:false});

describe('College historical source guide crosswalk',()=>{
    it('maps exactly 26 verified institutional provider identities to actual 2026 Round 5 aggregate records',()=>{
        const members=validateJoSaaBTechMembership(membership).institutions;
        expect(crosswalk.rows).toHaveLength(26);
        expect(new Set(crosswalk.rows.map(row=>row.sourceId)).size).toBe(26);
        expect(crosswalk.rows.filter(row=>row.scope==='IIT')).toHaveLength(14);
        expect(crosswalk.rows.filter(row=>row.scope==='NIT')).toHaveLength(10);
        expect(crosswalk.rows.filter(row=>row.scope==='GFTI')).toHaveLength(2);
        for(const row of crosswalk.rows){
            const member=members.find(g=>g.identity.sourceId===row.sourceId);
            const {scope,filterLabel,reportedInstituteName,...institution}=row;
            expect(institution).toEqual(member?.identity);
            expect(reportedInstituteName).toBe(member?.reportedInstituteName);
            if(scope==='IIT') expect(josaaCutoffRows.some(r=>r.sourceId===row.sourceId&&r.institutionName===filterLabel&&r.city===row.city&&r.state===row.state&&r.year===2026&&r.round===5)).toBe(true);
            else if(scope==='NIT') expect(josaaNitData.records.some(r=>r.institute===filterLabel)).toBe(true);
            else expect(josaaIiitGftiData.records.some(r=>r.scope==='GFTI'&&r.institute===filterLabel)).toBe(true);
            expect(getCollegeHistoricalRankGuide(identity(row))).toMatchObject({sourceScope:scope,filterLabel,year:2026,round:5});
        }
        expect(josaaNitData).toMatchObject({year:2026,round:5});
        expect(josaaIiitGftiData).toMatchObject({year:2026,round:5});
    });
    it('never guesses from institution type, partial identity, campus, unverified source or demo/draft',()=>{
        const row=crosswalk.rows[0],college=identity(row);
        expect(getCollegeHistoricalRankGuide(college)).not.toBeNull();
        for(const patch of [
            {name:college.name+' other campus'},{cityName:'Other campus'},{stateName:'Other state'},
            {ownership:'Private'},{contact:{website:'https://other.example/'}},{dataSourceNote:''},
            {dataSourceNote:'demo '+college.dataSourceNote},{status:'draft'},{isDeleted:true},{_id:null},
        ]) expect(getCollegeHistoricalRankGuide({...college,...patch})).toBeNull();
    });
});
