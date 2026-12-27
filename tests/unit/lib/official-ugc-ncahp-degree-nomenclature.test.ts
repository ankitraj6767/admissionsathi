import { describe,it,expect } from 'vitest';
import { getStaticSitemapEntries } from '@/config/sitemap';
import { RESERVED_PAGE_SLUGS } from '@/db/models/site.model';
import { STUDENT_TOOL_LINKS } from '@/config/student-tools-navigation';
import raw from '../../../data/verified/ugc-ncahp-degree-nomenclature-2026-amendment5.json';
import aicte from '../../../data/verified/aicte-aph-2024-27-technical-nomenclature.json';
import { validateUgcNcahpNomenclature,ugcNcahpSummary,parseUgcNcahpFilters,searchUgcNcahpNomenclature,ugcNcahpPageHref,UGC_NCAHP_ROUTE } from '@/lib/official-ugc-ncahp-degree-nomenclature';
const range=(a:number,b:number)=>Array.from({length:b-a+1},(_,n)=>n+a);
describe('2026 Fifth Amendment UGC/NCAHP exact printed degree taxonomy',()=>{
    it('retains edition, date, source hash, all 54 literal serials in source order, counts and pages without duplication',()=>{
        const d=validateUgcNcahpNomenclature(raw);expect(d.source).toMatchObject({notificationDate:'2026-08-27',coveringCircularDate:'2026-09-16',ncahpCommunicationDate:'2026-07-03',gazetteIssue:524,sourcePdfSha256:'61168d0761fabf181b8b98108e90e8f88d951d06886702405cee491d1d54cbef'});
        expect(d.records.map(r=>r.serial)).toEqual([100,101,102,103,...range(143,150),104,105,...range(151,190)]);
        expect(new Set(d.records.map(r=>r.expanded)).size).toBe(54);expect(new Set(d.records.map(r=>r.abbreviated)).size).toBe(54);
        expect(d.records.filter(r=>r.section==='NEW SPECIFIED DEGREES').map(r=>r.serial)).toEqual(range(158,190));
        expect(d.records.filter(r=>r.level==='BACHELOR’S')).toHaveLength(16);expect(d.records.filter(r=>r.level==='MASTER’S')).toHaveLength(38);
        expect(d.records.every(r=>r.pdfPage>=8&&r.pdfPage<=12&&r.gazettePage===r.pdfPage-2&&r.entryQualification===(r.level==='BACHELOR’S'?'10+2':'BACHELOR’S'))).toBe(true);
        expect(d.records.find(r=>r.serial===164)).toMatchObject({abbreviated:'M.ACP',expanded:'Master of Advance Care Paramedics',minimumDurationYears:2,pdfPage:10});
        expect(d.records.find(r=>r.serial===177)).toMatchObject({abbreviated:'B.RTT',expanded:'Bachelor of Radiation Therapy Technology',minimumDurationYears:4,pdfPage:11});
        expect(d.records.find(r=>r.serial===180)).toMatchObject({minimumDurationYears:3,pdfPage:11});expect(d.records.find(r=>r.serial===181)).toMatchObject({minimumDurationYears:3,pdfPage:11});
        expect(d.records.find(r=>r.serial===190)).toMatchObject({abbreviated:'M.Sc. (HIM)',expanded:'Master of Science in Health Information Management',minimumDurationYears:2,pdfPage:12});
        expect(aicte.levelTitleCount).toBe(1174);expect(d.state).toBe('source-only-degree-nomenclature-not-institution-offerings');expect(d.canonicalIdentityReview.state).toBe('no-canonical-course-inference');
    });
    it('preserves changed minimum durations/abbreviation and exact specialized historical rule without generic awards',()=>{
        expect(raw.revisionNotes).toMatchObject([{serial:100,priorMinimumYears:4,minimumYears:5},{serial:101,kind:'abbreviation-modified'},{serial:102,priorMinimumYears:4.5,minimumYears:5},{serial:104,priorMinimumYears:4.5,minimumYears:5}]);
        expect(raw.specializationRule).toMatchObject({appliesFromAcademicYear:'2026-27',occupationalTherapySerials:[103,...range(143,150)],physiotherapySerials:[105,...range(151,157)],sourcePdfPages:[1,2,9,10]});
        expect(searchUgcNcahpNomenclature(parseUgcNcahpFilters({q:'MPT'})).rows.map(r=>r.serial)).toEqual([105,...range(151,157)]);
        expect(searchUgcNcahpNomenclature(parseUgcNcahpFilters({q:'MOT'})).rows.map(r=>r.serial)).toEqual([103,...range(143,150)]);
        expect(raw.records.some(r=>['M.PT','M.OT','Master of Physiotherapy','Master of Occupational Therapy'].includes(r.abbreviated)||['Master of Physiotherapy','Master of Occupational Therapy'].includes(r.expanded))).toBe(false);
        expect(raw.records.filter(r=>[100,102,104].includes(r.serial)).map(r=>r.minimumDurationYears)).toEqual([5,5,5]);
    });
    it('paginates 12 rows in stable source order, composes exact level/section/search with bounded page',()=>{
        const all=Array.from({length:5},(_,i)=>searchUgcNcahpNomenclature(parseUgcNcahpFilters({page:String(i+1)})));
        expect(all.map(p=>p.rows.length)).toEqual([12,12,12,12,6]);expect(all.flatMap(p=>p.rows.map(r=>r.serial))).toEqual(raw.records.map(r=>r.serial));
        expect(searchUgcNcahpNomenclature(parseUgcNcahpFilters({page:'99999'}))).toMatchObject({page:5,first:49,last:54,total:54});
        const f=parseUgcNcahpFilters({level:'master',section:'new',q:'medical laboratory'});expect(searchUgcNcahpNomenclature(f).rows.map(r=>r.serial)).toEqual([159,160,161,162]);
        expect(ugcNcahpPageHref(f,2)).toBe(UGC_NCAHP_ROUTE+'?q=medical+laboratory&level=master&section=new&page=2');
        expect(searchUgcNcahpNomenclature(parseUgcNcahpFilters({level:'bachelor',section:'new',q:'respiratory'})).rows.map(r=>r.serial)).toEqual([186]);
        for(const query of [{level:['master','bachelor']},{level:'fake'},{section:'fake'},{section:['new']},{page:'1.2'},{page:'0'},{q:['a','b']},{q:'a'.repeat(161)}]){const f=parseUgcNcahpFilters(query);expect(f.invalid).toBe(true);expect(searchUgcNcahpNomenclature(f).total).toBe(0);}
    });
    it('has one exact public discovery navigation and sitemap entry',()=>{
        expect(STUDENT_TOOL_LINKS.filter(r=>r.url===UGC_NCAHP_ROUTE)).toMatchObject([{headerParent:'/courses',footerParent:'/courses',headerGroup:'Official programme evidence'}]);
        expect(getStaticSitemapEntries().filter(r=>r.url===UGC_NCAHP_ROUTE)).toHaveLength(1);
        expect(RESERVED_PAGE_SLUGS.filter(slug=>slug===UGC_NCAHP_ROUTE.slice(1))).toHaveLength(1);
    });
    it('rejects any revision, title, scope, order, serial or source modification of reviewed snapshot',()=>{
        const variants=[()=>{const d=structuredClone(raw);d.source.notificationDate='2025-08-27';return d;},()=>{const d=structuredClone(raw);d.records.reverse();return d;},()=>{const d=structuredClone(raw);d.records.push(d.records[0]);return d;},()=>{const d=structuredClone(raw);d.records[0].minimumDurationYears=4;return d;},()=>{const d=structuredClone(raw);d.records[0].expanded='Fake degree';return d;}];
        for(const variant of variants)expect(()=>validateUgcNcahpNomenclature(variant())).toThrow();expect(ugcNcahpSummary.total).toBe(54);
    });
});
