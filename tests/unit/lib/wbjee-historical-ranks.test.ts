import {describe,it,expect} from 'vitest';
import {wbjeeData,parseWbjeeData,filterWbjeeRows,DEFAULT_WBJEE_FILTERS,wbjeeProgrammeSource} from '@/lib/wbjee-historical-ranks';
describe('WBJEE official historical ranks',()=>{
    it('retains 56 exact source rows with both quota and seat category',()=>{
        expect(wbjeeData.rows).toHaveLength(56);
        expect(wbjeeData.rows.find(r=>r.serial===1381)).toMatchObject({openingRankRaw:'17',closingRankRaw:'108',quota:'Home State',category:'Open',rankKind:'WBJEE General Merit Rank (GMR)'});
        expect(wbjeeData.rows.find(r=>r.serial===2979)).toMatchObject({openingRankRaw:'17.0',closingRankRaw:'17.0',quota:'All India',round:2});
        expect(wbjeeData.rows.every(r=>wbjeeProgrammeSource(r)?.startsWith('https://'))).toBe(true);
    });
    it('keeps rounds and category/quota distinct and TFW source labels intact',()=>{
        expect(filterWbjeeRows(wbjeeData.rows,DEFAULT_WBJEE_FILTERS).map(r=>r.serial)).toEqual([1381,1546,1555]);
        expect(filterWbjeeRows(wbjeeData.rows,{...DEFAULT_WBJEE_FILTERS,round:2,category:'Tuition Fee Waiver',institute:'Jadavpur University'}).map(r=>r.serial)).toEqual([2963,2985]);
        expect(filterWbjeeRows(wbjeeData.rows,{...DEFAULT_WBJEE_FILTERS,quota:'All India',category:'SC'})).toEqual([]);
    });
    it('rejects duplicate, changed source identity, category rank and mixed seat type',()=>{
        for(const mutation of [
            (x:typeof wbjeeData)=>{x.rows[0]=x.rows[1];},
            (x:typeof wbjeeData)=>{x.rows[0].institute='University Of Calcutta';},
            (x:typeof wbjeeData)=>{Object.assign(x.rows[0],{rankKind:'SC rank'});},
            (x:typeof wbjeeData)=>{Object.assign(x.rows[0],{seatType:'JEE(Main) Seats'});},
            (x:typeof wbjeeData)=>{x.rows[0].closingRankRaw='1';},
        ]){const altered=structuredClone(wbjeeData);mutation(altered);expect(()=>parseWbjeeData(altered)).toThrow();}
    });
});
