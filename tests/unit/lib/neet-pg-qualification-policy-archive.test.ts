import {describe,it,expect} from 'vitest';
import {NEET_PG_POLICY_ARCHIVE,queryNeetPgPolicyArchive} from '@/lib/neet-pg-qualification-policy-archive';
describe('historical NEET PG notice archive',()=>{
 it('contains six distinct notice scopes, including no fabricated 2024 scores',()=>{
  expect(new Set(NEET_PG_POLICY_ARCHIVE.map(n=>n.id)).size).toBe(6);
  const rows=NEET_PG_POLICY_ARCHIVE.flatMap(n=>Array.from(n.rows as readonly {score:number|null}[]));
  expect(rows).toHaveLength(18);
  expect(rows.filter(r=>r.score===null)).toHaveLength(6);
  expect(NEET_PG_POLICY_ARCHIVE.filter(n=>n.year===2024).every(n=>n.rows.every(r=>r.score===null))).toBe(true);
 });
 it('preserves literal category labels and source notice revisions',()=>{
  expect(queryNeetPgPolicyArchive('2021-initial')?.rows.map(r=>[r.percentile,r.score])).toEqual([[50,302],[40,265],[45,283]]);
  expect(queryNeetPgPolicyArchive('2022-october')?.rows.map(r=>[r.percentile,r.score])).toEqual([[25,201],[20,186],[15,169]]);
  expect(queryNeetPgPolicyArchive('2023-initial')?.rows.map(r=>[r.percentile,r.score])).toEqual([[50,291],[45,274],[40,257]]);
  expect(queryNeetPgPolicyArchive('2024-february-revision')?.rows.map(r=>r.percentile)).toEqual([5,5,5]);
 });
 it('rejects repeated, aliased, unsupported or later year selections',()=>{
  for(const bad of ['',null,2024,['2021-initial'],'2026-initial','2021','2024','2023-revised'])expect(queryNeetPgPolicyArchive(bad)).toBeNull();
 });
});
