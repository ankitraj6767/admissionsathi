import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/nonranked-campus-media-2.json';
import prior from '../../../data/verified/nonranked-campus-media-1.json';
import {getNonrankedCampusMediaReferencesCohort2} from '@/lib/nonranked-campus-media-cohort2';

const profile=(r:typeof data.rows[number])=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'});
describe('additional exact nonranked campus media source references',()=>{
    it('resolves 22 exact published source identities distinct from earlier cohort; rejects spoofed or unpublished profiles',()=>{
        expect(data.rows).toHaveLength(22);
        expect(data.rows.every(r=>!prior.rows.some(p=>p.sourceId===r.sourceId))).toBe(true);
        for(const r of data.rows){
            const p=profile(r);
            expect(getNonrankedCampusMediaReferencesCohort2(p)).toEqual([r]);
            for(const invalid of [
                {...p,status:'draft'},{...p,isDeleted:true},{...p,name:p.name+' other'},{...p,cityName:'Other city'},
                {...p,ownership:'Other'},{...p,contact:{website:'https://example.org/'}},
                {...p,dataSourceNote:p.dataSourceNote+' demo data'},
                {...p,dataSourceNote:p.dataSourceNote.replace(r.locationSource,r.locationSource+'?spoof=1')},
                {...p,dataSourceNote:p.dataSourceNote.replace(r.sourceId,r.sourceId+'-other')},
            ])expect(getNonrankedCampusMediaReferencesCohort2(invalid)).toEqual([]);
        }
    });
    it('keeps historical/cross-campus and medical source scope explicit; no binary or video player fields',()=>{
        expect(data.rows.find(r=>r.sourceId==='issuer-nit-sikkim')?.sourceScope).toContain('Historical temporary-campus');
        expect(data.rows.find(r=>r.sourceId==='issuer-central-university-kerala')?.sourceScope).toContain('not treated as the main site');
        expect(data.rows.find(r=>r.sourceId==='issuer-aiims-nagpur')?.sourceScope).toContain('No patient imagery');
        expect(data.rows.filter(r=>r.kind==='photo-document')).toHaveLength(19);
        expect(data.rows.filter(r=>r.kind==='campus-tour-page')).toHaveLength(2);
        expect(data.rows.every(r=>!Object.hasOwn(r,'imageUrl')&&!Object.hasOwn(r,'videoId'))).toBe(true);
    });
});
