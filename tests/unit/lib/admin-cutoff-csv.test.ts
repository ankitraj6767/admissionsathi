import {describe,expect,it} from 'vitest';
import {autoMapCutoffColumns,parseCutoffCsv} from '@/lib/admin/cutoff-csv';

describe('strict cutoff source CSV shape',()=>{
    it('preserves quoted commas, escaped quotes, LF/CRLF inside values, trims outer whitespace and strips BOM',()=>{
        const result=parseCutoffCsv('\uFEFF collegeName , branchName,closingRank\r\n"Institute, Campus","B.Tech ""Special""\r\nProgramme", 100 \r\n"Second\nInstitute", Programme ,200\r\n');
        expect(result).toEqual({headers:['collegeName','branchName','closingRank'],rows:[
            {collegeName:'Institute, Campus',branchName:'B.Tech "Special"\r\nProgramme',closingRank:'100'},
            {collegeName:'Second\nInstitute',branchName:'Programme',closingRank:'200'},
        ]});
    });
    it('ignores only blank physical records, preserves explicitly empty cells for normal row validation',()=>{
        expect(parseCutoffCsv('a,b\n\n   \n,\n"",x\n').rows).toEqual([{a:'',b:''},{a:'',b:'x'}]);
    });
    it.each([
        ['a,a\n10,900','Duplicate'],
        ['a, \nx,y','must not be empty'],
        ['a,b\n1','Expected 2 columns but found 1'],
        ['a,b\n1,2,3','Expected 2 columns but found 3'],
        ['a,b\n"x,2','no closing quote'],
        ['a,b\n"x"oops,2','Unexpected characters'],
        ['a,b\nx"oops",2','Quotes in an unquoted'],
        ['a,b\n','at least one data row'],
        ['', 'at least one data row'],
    ])('rejects ambiguous structural input %#',(file,message)=>{
        expect(()=>parseCutoffCsv(file)).toThrow(message);
    });
    it('honors existing 20,000 row cap without truncating',()=>{
        expect(parseCutoffCsv('a\n'+'x\n'.repeat(20_000)).rows).toHaveLength(20_000);
        expect(()=>parseCutoffCsv('a\n'+'x\n'.repeat(20_001))).toThrow('20,000');
    });
    it('maps unique normalized header candidates only, leaving ambiguous choices for explicit mapping',()=>{
        expect(autoMapCutoffColumns([' College Name ','Closing Rank','closing_rank','branchName'],['collegeName','closingRank','branchName','quota'])).toEqual({collegeName:' College Name ',branchName:'branchName'});
    });
});
