import { describe, expect, it } from 'vitest';
import { parseTechnicalFilters, searchTechnicalNomenclature, technicalPageHref, technicalSummary,
    validateAicteNomenclature } from '@/lib/official-aicte-technical-nomenclature';
import manifest from '../../../data/verified/aicte-aph-2024-27-technical-nomenclature.json';

describe('reviewed official AICTE course nomenclature snapshot',()=>{
    it('pins 1174 level-specific titles (858 title strings) and excludes ambiguous section continuation',()=>{
        const m=validateAicteNomenclature(manifest);
        expect(m.records).toHaveLength(1174);
        expect(m.countsBySection).toEqual({'11.1':341,'11.2':49,'11.3':268,'11.6':516});
        expect(m.duplicateCells).toBe(187);
        expect(m.records.flatMap(r=>r.pdfPages)).not.toContain(145);
        expect(technicalSummary.titleStringCount).toBe(858);
    });
    it('preserves identical title names at distinct qualification levels and exact source page pointers',()=>{
        const result=searchTechnicalNomenclature(parseTechnicalFilters({q:'3-D Animation and Graphics'}));
        expect(result.rows).toContainEqual({section:'11.1',title:'3-D Animation and Graphics',pdfPages:[129,130]});
        expect(result.rows).toContainEqual({section:'11.3',title:'3-D Animation and Graphics',pdfPages:[135]});
    });
    it('bounds pages and only returns 24 result rows',()=>{
        expect(searchTechnicalNomenclature(parseTechnicalFilters({})).rows).toHaveLength(24);
        const last=searchTechnicalNomenclature(parseTechnicalFilters({page:'99999'}));
        expect(last.page).toBe(49);
        expect(last.last).toBe(1174);
        expect(last.rows).toHaveLength(22);
    });
    it('combines exact level scope and search, preserves query in pagination and handles no matches',()=>{
        const filters=parseTechnicalFilters({section:'11.2',q:'Computer'});
        const result=searchTechnicalNomenclature(filters);
        expect(result.total).toBeGreaterThan(0);
        expect(result.rows.every(row=>row.section==='11.2'&&row.title.toLowerCase().includes('computer'))).toBe(true);
        expect(technicalPageHref(filters,2)).toBe('/official-technical-course-nomenclature?q=Computer&section=11.2&page=2');
        expect(searchTechnicalNomenclature(parseTechnicalFilters({q:'missing fictitious item 12345',page:'5'}))).toEqual({rows:[],total:0,page:1,pageCount:1,first:0,last:0});
    });
    it('rejects unsupported filters and altered/fabricated source facts',()=>{
        expect(parseTechnicalFilters({section:'11.4',q:['a','b'],page:'-1'})).toEqual({section:'',q:'',page:1});
        const modified=structuredClone(manifest);modified.records[0].title='New fictitious title';
        expect(()=>validateAicteNomenclature(modified)).toThrow(/snapshot differs/);
        expect(()=>validateAicteNomenclature({...manifest,sourceUrl:'https://example.invalid/'})).toThrow();
    });
});
