import {describe,expect,it} from 'vitest';
import facilities from '../../../data/verified/nonranked-campus-facilities-gap-6.json';
import media from '../../../data/verified/nonranked-campus-media-1.json';
import {getNonrankedCampusFacilityGap6,getNonrankedCampusMediaReferences} from '@/lib/nonranked-campus-references';
type Identity=typeof facilities.institutions[number]|typeof media.rows[number];
const profile=(r:Identity)=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'});
describe('final nonranked facility gap and official campus visual references',()=>{
    it('matches seven exact facility and eighteen distinct media IDs, rejects source/campus/ownership/site and publication mismatch',()=>{
        expect(facilities.institutions).toHaveLength(7);
        expect(media.rows).toHaveLength(18);
        for(const r of [...facilities.institutions,...media.rows]){
            const p=profile(r),resolve='items' in r?getNonrankedCampusFacilityGap6:getNonrankedCampusMediaReferences;
            const expected='items' in r?r:[r],no='items' in r?null:[];
            expect(resolve(p)).toEqual(expected);
            for(const changed of [
                {...p,status:'draft'},{...p,isDeleted:true},{...p,name:p.name+' other'},{...p,cityName:'Other city'},
                {...p,ownership:'Other'},{...p,contact:{website:'https://example.org/'}},
                {...p,dataSourceNote:p.dataSourceNote+' demo data'},
                {...p,dataSourceNote:p.dataSourceNote.replace(r.locationSource,r.locationSource+'?spoof=1')},
                {...p,dataSourceNote:p.dataSourceNote.replace(r.sourceId,r.sourceId+'-other')},
            ])expect(resolve(changed)).toEqual(no);
        }
    });
    it('keeps admin facilities and hostel data authoritative; historical and external links remain narrowly scoped',()=>{
        const r=facilities.institutions.find(r=>r.sourceId==='issuer-aiims-mangalagiri')!;
        expect(getNonrankedCampusFacilityGap6({...profile(r),facilities:['Admin facility']})).toBeNull();
        expect(getNonrankedCampusFacilityGap6({...profile(r),hostelAvailable:true})).toBeNull();
        expect(getNonrankedCampusFacilityGap6({...profile(r),hostelFeeRange:{min:0}})).toBeNull();
        const kaz=facilities.institutions.find(r=>r.sourceId==='issuer-private-assam-kaziranga-university')!;
        expect(getNonrankedCampusFacilityGap6(profile(kaz))?.items[0].sourceUrl).toBe('https://kzu.ac.in/library');
        expect(getNonrankedCampusFacilityGap6({...profile(kaz),contact:{website:'https://kzu.ac.in/'}})).toBeNull();
        expect(facilities.institutions.find(r=>r.sourceId==='issuer-aiims-rajkot')?.campusScope).toContain('no inference');
        expect(media.rows.find(r=>r.sourceId==='issuer-iiitdm-kurnool')?.sourceScope).toContain('not independently verified campus footage');
        expect(media.rows.every(r=>!Object.hasOwn(r,'imageUrl')&&!Object.hasOwn(r,'videoId'))).toBe(true);
    });
});
