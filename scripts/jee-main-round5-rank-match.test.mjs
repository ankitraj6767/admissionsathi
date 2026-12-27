import test from 'node:test';
import assert from 'node:assert/strict';
import * as libModule from '../src/lib/jee-main-round5-ranks.ts';
import * as scopeModule from '../src/lib/source-native-rank-scope.ts';
const {JEE_MAIN_COUNTS,JEE_MAIN_OPTIONS,parseJeeFilters,queryJeeMainRows,jeeMainHref}=libModule.default??libModule;
const {validateJosaaRankScope,validateMccRankScope,josaaRankListForSeatType,compareExactClosingRank,positiveRank}=scopeModule.default??scopeModule;
const programme='Computer Science and Engineering (4 Years, Bachelor of Technology)';
const g='Gender-Neutral';
const ai={year:2026,round:5,programme,quota:'AI',seatType:'OPEN',genderPool:g,rankList:'Common Rank List',institute:'',confirmedPool:true};
test('1,141 reviewed unique Round 5 source rows with strict source metadata and rank list semantics',()=>{
 assert.deepEqual(JEE_MAIN_COUNTS,{rows:1141,institutes:30,programmes:5,nit:573,iiit:286,gfti:282});
 const f=parseJeeFilters({});
 const first=queryJeeMainRows(f);assert.equal(first.total,1141);assert.equal(first.rows.length,24);
 let all=[];for(let page=1;page<=first.pageCount;page++) all.push(...queryJeeMainRows(parseJeeFilters({page:String(page)})).rows);
 assert.equal(new Set(all.map(row=>row.scope+'|'+row.sourceTableRow)).size,1141);
 for(const row of all){
  assert.match(row.sourceTableSha256,/^[a-f0-9]{64}$/);
  assert(row.sourceTableRow>0&&row.sourceTableRow<=row.sourceTableRowCount);
  assert.equal(row.openingRankList,josaaRankListForSeatType(row.seatType));
  assert.equal(row.closingRankList,row.openingRankList);
  assert(positiveRank(row.openingRankRaw)<=positiveRank(row.closingRankRaw));
 }
 assert.equal(all.filter(r=>r.quota==='AI'&&r.seatType==='OPEN'&&r.genderPool===g).length,45);
});
test('exact scope filtering does not mix source quota, pool, seat category or round',()=>{
 const f=parseJeeFilters({programme,quota:'AI',seatType:'OPEN',genderPool:g,round:'5'});
 const result=queryJeeMainRows(f);
 assert(result.rows.every(row=>row.quota==='AI'&&row.seatType==='OPEN'&&row.genderPool===g&&row.programme===programme&&row.closingRankList==='Common Rank List'));
 assert(result.rows.some(row=>row.sourceTableRow===1&&row.scope==='IIIT'&&row.closingRankRaw==='8888'));
 for(const bad of [{round:'4'},{round:'6'},{round:['5','5']},{quota:'Management'},{seatType:'General'},{genderPool:'Female'},{scope:'IIT'},{programme:['a','b']}]){
  const filters=parseJeeFilters(bad);assert(filters.invalid);assert.throws(()=>queryJeeMainRows(filters));
 }
 const url=new URL(jeeMainHref(f,2),'https://example.invalid');assert.equal(url.searchParams.get('quota'),'AI');assert.equal(url.searchParams.get('seatType'),'OPEN');assert.equal(url.searchParams.get('page'),'2');
});
test('rank-list validator rejects false rank semantics, eligibility assumptions and missing institute scope',()=>{
 assert(validateJosaaRankScope(ai,JEE_MAIN_OPTIONS).valid);
 for(const changes of [
  {round:4},{year:2025},{quota:'HS'},{quota:'OS'},{quota:'GO'},{quota:'JK'},
  {genderPool:'Female'},{rankList:'Category rank'},{seatType:'SC'},{seatType:'OPEN (PwD)'},{confirmedPool:false},
  {programme:'unverified'},{institute:'unknown institution'},
 ])assert(!validateJosaaRankScope({...ai,...changes},JEE_MAIN_OPTIONS).valid,JSON.stringify(changes));
 assert(validateJosaaRankScope({...ai,seatType:'SC',rankList:'Category rank'},JEE_MAIN_OPTIONS).valid);
 assert(validateJosaaRankScope({...ai,seatType:'SC (PwD)',rankList:'PwD category rank'},JEE_MAIN_OPTIONS).valid);
 assert(validateJosaaRankScope({...ai,quota:'HS',institute:'National Institute of Technology Patna'},JEE_MAIN_OPTIONS).valid);
 assert(!validateJosaaRankScope({...ai,quota:'HS',institute:'National Institute of Technology Patna',confirmedPool:false},JEE_MAIN_OPTIONS).valid);
 assert.equal(compareExactClosingRank('8888','8888'),'at-or-better');
 assert.equal(compareExactClosingRank('8889','8888'),'beyond');
 for(const v of ['0','1e3','1.4','1P','NaN',''])assert.equal(compareExactClosingRank(v,'100'),'not-comparable');
 assert.equal(compareExactClosingRank('1','12P'),'not-comparable');
});
test('MCC dataset-specific adapter uses allocated category and exact overall rank scope, not candidate category or state rank',()=>{
 const evidence={exam:'NEET PG',year:2026,round:1,programmes:['M.D. General Medicine'],quotas:['All India'],allottedCategories:['Open','OBC']};
 const valid={exam:'NEET PG',year:2026,round:1,programme:'M.D. General Medicine',quota:'All India',allottedCategory:'Open',rankList:'MCC reported overall rank',confirmedScope:true};
 assert(validateMccRankScope(valid,evidence).valid);
 for(const change of [{exam:'NEET UG'},{round:2},{round:0},{year:2025},{programme:'MBBS'},{quota:'NRI'},{allottedCategory:'General'},{rankList:'Category rank'},{confirmedScope:false}])
  assert(!validateMccRankScope({...valid,...change},evidence).valid);
});

test('every current eligible exact rank pool fits the 24-row page; complete AI CSE pool is 19 genuine institution labels',()=>{
 const first=queryJeeMainRows(parseJeeFilters({}));
 const groups=new Map();
 for(let page=1;page<=first.pageCount;page++){
  for(const row of queryJeeMainRows(parseJeeFilters({page:String(page)})).rows){
   const key=JSON.stringify([row.programme,row.quota,row.seatType,row.genderPool,row.quota==='AI'?'':row.institute]);
   const group=groups.get(key)??[];
   group.push(row);
   groups.set(key,group);
  }
 }
 assert.equal(groups.size,736);
 assert.equal(Math.max(...[...groups.values()].map(r=>r.length)),19);
 for(const group of groups.values()){
  assert(group.length<=24);
  assert.equal(new Set(group.map(row=>row.scope+'|'+row.institute)).size,group.length);
 }
 const all=queryJeeMainRows(parseJeeFilters({programme,quota:'AI',seatType:'OPEN',genderPool:g}));
 assert.equal(all.total,19);assert.equal(all.rows.length,19);assert.equal(all.pageCount,1);
 for(const [rank,matches] of [['8888',19],['8889',18],['30000',11],['50000',5],['9999999',0]]){
  assert.equal(all.rows.filter(row=>compareExactClosingRank(rank,row.closingRankRaw)==='at-or-better').length,matches);
 }
});
