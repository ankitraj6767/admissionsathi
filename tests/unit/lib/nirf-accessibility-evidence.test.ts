import {describe,expect,it} from 'vitest';
import rows from '../../../data/verified/nirf-2025-accessibility-evidence-1.json';
import {getNirfAccessibilityEvidence} from '@/lib/nirf-accessibility-evidence';

const fixture=(r:typeof rows.institutions[number])=>({name:r.institutionName,cityName:r.city,stateName:r.state,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:'Source ('+r.sourceId+'): '+r.rankingSource+'.'});
describe('historical institution accessibility source evidence',()=>{
 it('returns all exact published source matches only',()=>{
  for(const r of rows.institutions)expect(getNirfAccessibilityEvidence(fixture(r))).toEqual(r);
 });
 it('rejects wrong campus, stale/hidden/demo identity, spoof URLs and unreviewed markers',()=>{
  const r=rows.institutions[0],base=fixture(r);
  for(const candidate of [
   {...base,cityName:'Wrong city'}, {...base,name:base.name+' alias'}, {...base,status:'draft'}, {...base,isDeleted:true},
   {...base,contact:{website:'https://example.org/'}},{...base,dataSourceNote:'Demo data. '+base.dataSourceNote},
   {...base,dataSourceNote:base.dataSourceNote.replace(r.rankingSource,r.rankingSource+'/other')},
  ])expect(getNirfAccessibilityEvidence(candidate)).toBeNull();
 });
});
