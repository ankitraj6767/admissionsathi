import { describe,it,expect } from 'vitest';
import raw from '../../../data/verified/ugc-nontechnical-degree-nomenclature-2014-2022-review.json';
import ncahp from '../../../data/verified/ugc-ncahp-degree-nomenclature-2026-amendment5.json';
import { STUDENT_TOOL_LINKS } from '@/config/student-tools-navigation';
import { getStaticSitemapEntries } from '@/config/sitemap';
import { RESERVED_PAGE_SLUGS } from '@/db/models/site.model';
import { validateUgcHistoricalDegreeNomenclature,parseUgcHistoryFilters,searchUgcHistory,ugcHistorySourceHref,ugcHistoryPageHref,UGC_HISTORY_ROUTE } from '@/lib/official-ugc-historical-degree-nomenclature';
const range=(a:number,b:number)=>Array.from({length:b-a+1},(_,i)=>a+i);
describe('historical UGC degree nomenclature archive, literal historical edition scope only',()=>{
    it('retains exact 40 serials and 45 edition rows with all six source hashes, printed levels and exact page locators',()=>{
        const m=validateUgcHistoricalDegreeNomenclature(raw);expect(m.counts).toMatchObject({uniqueGazetteSerials:40,printedEditionRows:45,original2014Serials:34,new2016Serials:2,new2022Serials:4,explicitlyRevisedSerials:5});
        expect(m.records.map(r=>r.serial)).toEqual([...range(14,31),...range(38,47),...range(54,59),131,132,139,140,141,142]);expect(m.records.flatMap(r=>r.editionHistory)).toHaveLength(45);expect(m.sources).toHaveLength(6);
        for(const s of m.sources){expect(s.pdfSha256).toMatch(/^[a-f0-9]{64}$/);expect(new URL(s.url).hostname).toBe('www.ugc.gov.in');}
        for(const r of m.records)for(const e of r.editionHistory){const s=m.sources.find(s=>s.id===e.sourceId)!;expect(ugcHistorySourceHref(e.sourceId,e.physicalPdfPage)).toBe(s.url+'#page='+e.physicalPdfPage);if(e.editionYear===2014)expect(e.printedGazettePage).toBe(2976+e.physicalPdfPage);}
        expect(m.records.find(r=>r.serial===18)?.editionHistory[0]).toMatchObject({abbreviated:'BA/ B.A. (Hons)',expanded:'Bachelor of Arts/ Bachelor of Arts (Hons)',level:'BACHELOR’S',printedMinimumDurationYears:3,physicalPdfPage:12});
        expect(m.records.find(r=>r.serial===31)?.editionHistory[0]).toMatchObject({abbreviated:'LLD',expanded:'Doctor of Law',level:'Post PhD',printedMinimumDurationYears:2});
        expect(ncahp.records).toHaveLength(54);expect(m.records.every(r=>!ncahp.records.some(n=>n.serial===r.serial))).toBe(true);
    });
    it('keeps explicit prior/replacement history and six later sports rows without counting amended versions as extra serials',()=>{
        const revised=raw.records.filter(r=>r.editionHistory.length===2);expect(revised.map(r=>r.serial)).toEqual([24,26,27,28,57]);
        for(const r of revised.slice(0,4))expect(r.editionHistory.map(e=>[e.editionYear,e.printedMinimumDurationYears,e.physicalPdfPage])).toEqual([[2014,1,12],[2015,2,2]]);
        expect(revised[4].editionHistory.map(e=>[e.editionYear,e.printedMinimumDurationYears,e.physicalPdfPage])).toEqual([[2014,3,14],[2022,2,6]]);
        expect(raw.records.find(r=>r.serial===25)?.editionHistory).toHaveLength(1);
        expect(raw.records.filter(r=>[131,132,139,140,141,142].includes(r.serial)).map(r=>r.editionHistory[0].abbreviated)).toEqual(['BPES','MPES','B.S.M.','M.S.M.','B.S.S.','M.S.S.']);
        expect(raw.records.find(r=>r.serial===141)?.editionHistory[0]).toMatchObject({expanded:'Bachelor of Sports Science',printedMinimumDurationYears:3,physicalPdfPage:7});
        expect(raw.laterStandardsContext).toMatchObject({sourceId:'ugc2025-standards',physicalPdfPages:[12,13,14],provisions:['11.0','11.4','11.5','Annexure I']});
        expect(raw.nonClaims[0]).toMatch(/do not assert the old minimum is currently applicable/);
    });
    it('paginates serials with full edition history, exact level and discipline filters, and rejects malformed filters',()=>{
        const pages=Array.from({length:4},(_,i)=>searchUgcHistory(parseUgcHistoryFilters({page:String(i+1)})));
        expect(pages.map(p=>p.rows.length)).toEqual([12,12,12,4]);expect(pages.flatMap(p=>p.rows.map(r=>r.serial))).toEqual(raw.records.map(r=>r.serial));
        expect(searchUgcHistory(parseUgcHistoryFilters({page:'99999'}))).toMatchObject({page:4,first:37,last:40,total:40});
        const filters=parseUgcHistoryFilters({q:'library',level:'master',discipline:'Library & Information Sciences'});expect(searchUgcHistory(filters).rows.map(r=>r.serial)).toEqual([40,41]);
        expect(ugcHistoryPageHref(filters,2)).toBe(UGC_HISTORY_ROUTE+'?q=library&level=master&discipline=Library+%26+Information+Sciences&page=2');
        expect(searchUgcHistory(parseUgcHistoryFilters({level:'postPhd'})).rows.map(r=>r.serial)).toEqual([31]);
        expect(searchUgcHistory(parseUgcHistoryFilters({q:'BPEd'})).rows[0].editionHistory).toHaveLength(2);
        for(const q of [{q:['LLM','LLB']},{q:'x'.repeat(161)},{level:['master']},{discipline:['Sciences']},{discipline:'sciences'},{level:'wrong'},{page:'0'},{page:'1.1'}]){const p=parseUgcHistoryFilters(q);expect(p.invalid).toBe(true);expect(searchUgcHistory(p).total).toBe(0);}
        expect(ugcHistorySourceHref('fake',1)).toBeNull();expect(ugcHistorySourceHref('ugc2014',19)).toBeNull();
    });
    it('pins source snapshot and has a distinct reserved public route, one nav entry and one sitemap entry',()=>{
        const revised=structuredClone(raw);revised.records[0].editionHistory[0].printedMinimumDurationYears=3;expect(()=>validateUgcHistoricalDegreeNomenclature(revised)).toThrow();
        const deleted=structuredClone(raw);deleted.records[0].editionHistory.pop();expect(()=>validateUgcHistoricalDegreeNomenclature(deleted)).toThrow();
        expect(STUDENT_TOOL_LINKS.filter(r=>r.url===UGC_HISTORY_ROUTE)).toMatchObject([{headerParent:'/courses',footerParent:'/courses'}]);expect(getStaticSitemapEntries().filter(r=>r.url===UGC_HISTORY_ROUTE)).toHaveLength(1);expect(RESERVED_PAGE_SLUGS.filter(s=>s===UGC_HISTORY_ROUTE.slice(1))).toHaveLength(1);
    });
});
