import { renderToStaticMarkup } from 'react-dom/server';
import { describe,expect,it } from 'vitest';
import OfficialMedicalPgPage,{generateMetadata} from '@/app/(public)/official-medical-pg-programmes/page';
import ClatPgHistoricalRanksPage,{generateMetadata as clatMetadata} from '@/app/(public)/clat-pg-historical-ranks/page';
import {parseNmcPgFilters,searchNmcPgMatrix} from '@/lib/nmc-pg-programme-matrix';

describe('official programme and PG rank source pages',()=>{
    it('renders one bounded NMC page and keeps approved intake separate from vacancies',async()=>{
        const props={searchParams:Promise.resolve({})};
        const html=renderToStaticMarkup(await OfficialMedicalPgPage(props));
        expect(html).toContain('10,476');
        expect(html).toContain('68,305');
        expect(html).toContain('not live counselling availability');
        expect(html.match(/PDF page .*? · row /g)).toHaveLength(24);
        expect(html).toContain('href="/official-medical-pg-programmes?page=2"');
        expect((await generateMetadata(props)).robots).not.toMatchObject({index:false});
    });
    it('preserves exact source code and filters while disabling indexing',async()=>{
        const params={code:'TN/008/P/4',state:'Tamil Nadu'};
        const props={searchParams:Promise.resolve(params)};
        const html=renderToStaticMarkup(await OfficialMedicalPgPage(props));
        expect(html).toContain('TN/008/P/4');
        const result=searchNmcPgMatrix(parseNmcPgFilters(params));
        expect(html.match(/PDF page .*? · row /g)).toHaveLength(result.rows.length);
        expect((await generateMetadata(props)).robots).toMatchObject({index:false});
        const malicious=renderToStaticMarkup(await OfficialMedicalPgPage({searchParams:Promise.resolve({q:'private@example.invalid'})}));
        expect(malicious).not.toContain('private@example.invalid');
    });
    it('keeps CLAT PG distinct and filtered variants noindex',async()=>{
        const page=await ClatPgHistoricalRanksPage({searchParams:Promise.resolve({})});
        const html=renderToStaticMarkup(page);
        expect(html).toContain('CLAT PG historical cutoff ranks');
        expect(html).toContain('First Provisional Allotment List');
        expect((await clatMetadata({searchParams:Promise.resolve({programme:'1'})})).robots).toMatchObject({index:false});
    });
});
