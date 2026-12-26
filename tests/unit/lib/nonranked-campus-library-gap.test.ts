import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/nonranked-campus-library-gap-5.json';
import {getNonrankedCampusLibraryGap} from '@/lib/nonranked-campus-library-gap';

const profile=(r:typeof data.institutions[number])=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'});
describe('nonranked campus library gap source evidence',()=>{
    it('requires exact ownership, campus, source notes, website and published identity; defers to admin facilities',()=>{
        expect(data.institutions).toHaveLength(25);
        for(const r of data.institutions){
            const p=profile(r);
            expect(getNonrankedCampusLibraryGap(p)).toEqual(r);
            expect(getNonrankedCampusLibraryGap({...p,name:p.name+' other'})).toBeNull();
            expect(getNonrankedCampusLibraryGap({...p,cityName:'Other city'})).toBeNull();
            expect(getNonrankedCampusLibraryGap({...p,ownership:'Other'})).toBeNull();
            expect(getNonrankedCampusLibraryGap({...p,status:'draft'})).toBeNull();
            expect(getNonrankedCampusLibraryGap({...p,isDeleted:true})).toBeNull();
            expect(getNonrankedCampusLibraryGap({...p,contact:{website:'https://wrong.example/'}})).toBeNull();
            expect(getNonrankedCampusLibraryGap({...p,dataSourceNote:p.dataSourceNote+' demo data'})).toBeNull();
            expect(getNonrankedCampusLibraryGap({...p,dataSourceNote:p.dataSourceNote.replace(r.locationSource,r.locationSource+'?spoof=1')})).toBeNull();
            expect(getNonrankedCampusLibraryGap({...p,facilities:['Admin facility']})).toBeNull();
            expect(getNonrankedCampusLibraryGap({...p,hostelAvailable:true})).toEqual(r);
        }
    });
    it('preserves historical disclosure and does not imply remote learning residence or unavailable portal access',()=>{
        const rows=data.institutions;
        expect(rows.find(r=>r.sourceId==='issuer-ignou-new-delhi')?.campusScope).toContain('not residential');
        expect(rows.find(r=>r.sourceId==='issuer-manipur-university')?.campusScope).toContain('did not open independently');
        expect(rows.find(r=>r.sourceId==='issuer-goa-university')?.campusScope).toContain('historical');
        expect(rows.find(r=>r.sourceId==='issuer-hnb-garhwal-university')?.items[0]?.sourceUrl).toContain('#page=44');
        expect(rows.find(r=>r.sourceId==='issuer-aiims-deoghar')?.items[0]?.sourceUrl).toContain('?q=Central+Library&root=departments');
    });
});
