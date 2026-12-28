/** @vitest-environment jsdom */
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import first from '../../../data/verified/nirf-2025-cohort.json';
import fifth from '../../../data/verified/nirf-2025-cohort-5.json';
import neutral from '../../../data/verified/official-institution-identities-1.json';
import {matchHistoricalPgProfileLink} from '@/lib/historical-pg-profile-links';
import {HistoricalPgProfileLink} from '@/components/colleges/historical-pg-profile-link';
vi.mock('next/navigation',()=>({useRouter:()=>({push:vi.fn(),prefetch:vi.fn()}),usePathname:()=>'/colleges/example/courses'}));
afterEach(cleanup);
const cases=[
    ['IR-O-U-0500','banaras-hindu-university-varanasi','/official-bhu-pg-programmes'],
    ['IR-O-U-0120','university-of-delhi-delhi','/official-du-pg-programmes'],
    ['IR-O-U-0108','jamia-millia-islamia-new-delhi','/official-jmi-pg-programmes'],
    ['IR-O-U-0109','jawaharlal-nehru-university-new-delhi','/official-jnu-pg-programmes'],
    ['IR-O-U-0392','central-university-of-rajasthan-kishangarh','/official-curaj-pg-programmes'],
    ['IR-O-U-0195','university-of-jammu-jammu','/official-jammu-pg-programmes'],
    ['issuer-sikkim-university','sikkim-university-gangtok','/official-sikkim-pg-programmes'],
] as const;
function identity(sourceId:string,slug:string){
    const source=[...first.institutions,...fifth.institutions,...neutral.institutions].find(row=>row.sourceId===sourceId)!;
    const note='rankingSource' in source ? 'Source ('+source.sourceId+'): '+source.rankingSource+'. Reviewed.' :
        'Official institution identity ('+source.sourceId+'): '+source.governmentSource+'. Campus: '+source.locationSource+'. Rank and other metrics not verified.';
    return {_id:'0123456789abcdef01234567',slug,name:source.name,cityName:source.city,stateName:source.state,ownership:source.ownership,
        status:'published',isDeleted:false,contact:{website:source.website},dataSourceNote:note};
}
describe('exact published profile historical PG catalogue pointers',()=>{
    it.each(cases)('matches only the reviewed %s identity and exact route', (id,slug,href)=>{
        const c=identity(id,slug);
        expect(matchHistoricalPgProfileLink(c)).toEqual({href,institution:c.name});
        render(<HistoricalPgProfileLink college={c}/>);
        expect(screen.getByRole('region',{name:'Historical postgraduate programme catalogue'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Explore historical PG programme sources/})).toHaveAttribute('href',href);
        expect(screen.getByText(/not an active programme listing, a verified current offering/)).toBeInTheDocument();
    });
    it('fails closed on stale, malformed, unpublished, demo, or copied identities',()=>{
        const c=identity('IR-O-U-0195','university-of-jammu-jammu');
        for(const bad of [
            {...c,_id:['0123456789abcdef01234567']},
            {...c,_id:'invalid'},
            {...c,status:'draft'},
            {...c,isDeleted:true},
            {...c,isDeleted:undefined},
            {...c,name:'Central University of Jammu'},
            {...c,slug:'central-university-of-jammu-bagla'},
            {...c,cityName:'Bagla'},
            {...c,stateName:'Delhi'},
            {...c,ownership:'Private'},
            {...c,contact:{website:'https://www.cujammu.ac.in/'}},
            {...c,contact:{website:c.contact.website+'?x=1'}},
            {...c,dataSourceNote:c.dataSourceNote.replace('IR-O-U-0195','IR-O-U-0392')},
            {...c,dataSourceNote:'Demo '+c.dataSourceNote},
            {...c,dataSourceNote:null},
        ])expect(matchHistoricalPgProfileLink(bad)).toBeNull();
        render(<HistoricalPgProfileLink college={{...c,status:'draft'}}/>);
        expect(screen.queryByRole('link',{name:/Explore historical PG programme sources/})).toBeNull();
    });
    it('preserves only reviewed ranked delimiter compatibility; no altered issuer or missing notes',()=>{
        const c=identity('IR-O-U-0500','banaras-hindu-university-varanasi');
        expect(matchHistoricalPgProfileLink({...c,dataSourceNote:c.dataSourceNote.replace('): ', '), ')})).toBeTruthy();
        expect(matchHistoricalPgProfileLink({...c,dataSourceNote:c.dataSourceNote.replace('/2025/', '/2026/')})).toBeNull();
        const neutral=identity('issuer-sikkim-university','sikkim-university-gangtok');
        expect(matchHistoricalPgProfileLink({...neutral,dataSourceNote:neutral.dataSourceNote.replace('Campus: ','Location: ')})).toBeNull();
    });
});
