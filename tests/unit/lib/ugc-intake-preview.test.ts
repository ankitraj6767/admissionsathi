import {describe,expect,it} from 'vitest';
import {getUgcIntakeSourceReview,makeUgcIntakePreview} from '@/lib/admin/ugc-intake-preview';
import {getUgcRegistrySourceRows} from '@/lib/ugc-registry-data';
import type {UgcCollisionDocuments} from '@/lib/admin/ugc-intake-policy.mjs';

const rows=getUgcRegistrySourceRows();
const eligible=rows.map(row=>getUgcIntakeSourceReview(row.kind,row.sourceId)).filter(value=>value?.candidate);
const row=eligible[0]!;
const candidate=row.candidate!;
const snapshot:UgcCollisionDocuments={colleges:[],rankings:[],states:[{_id:'state',name:candidate.city.state,status:'active'}],cities:[{_id:'city',name:candidate.city.city,stateName:candidate.city.state,state:'state',status:'active'}]};
describe('read-only one-source UGC intake review',()=>{
 it('matches exact source tuple and preserves the existing CLI source-only candidate count',()=>{
    expect(rows).toHaveLength(2807);expect(eligible).toHaveLength(1305);
    expect(eligible.filter(r=>r?.row.kind==='college')).toHaveLength(986);
    expect(eligible.filter(r=>r?.row.kind==='university')).toHaveLength(319);
    expect(getUgcIntakeSourceReview('college',['id'])).toBeNull();
    expect(getUgcIntakeSourceReview(row.row.kind==='college'?'university':'college',row.row.sourceId)).toBeNull();
    expect(getUgcIntakeSourceReview(row.row.kind,row.row.name)).toBeNull();
 });
 it('only returns the one exact source and positive candidate projection, never canonical records',()=>{
    const preview=makeUgcIntakePreview(row,snapshot);
    expect(preview.state).toBe('reviewable');expect(preview.candidate?.sourceNote).toContain(row.row.sourceId);
    expect(preview.candidate?.pin).toMatch(/^\d{6}$/);expect(preview.candidate?.city).toBe(candidate.city.city);
    expect(preview).not.toHaveProperty('docs');expect(preview).not.toHaveProperty('id');
    expect(preview.candidate).not.toHaveProperty('_id');expect(preview.candidate).not.toHaveProperty('status');
 });
 it('protects all existing aliases, historical ranking identities, markers, ambiguous geography and DB unavailable',()=>{
    const fixtures:UgcCollisionDocuments[]=[
      {...snapshot,colleges:[{_id:'private-id',name:'Renamed record',aliases:[row.row.name]}]},
      {...snapshot,rankings:[{_id:'rank-id',collegeName:row.row.name}]},
      {...snapshot,colleges:[{_id:'private-id',dataSourceNote:'UGC registry source '+row.row.sourceId+'; retained'}]},
      {...snapshot,states:[...snapshot.states,{_id:'second',name:candidate.city.state,status:'active'}]},
      {...snapshot,cities:[{...snapshot.cities[0],status:'inactive'}]},
    ];
    for(const docs of fixtures){const preview=makeUgcIntakePreview(row,docs);expect(preview.state).toBe('protected');expect(preview.candidate).toBeUndefined();expect(JSON.stringify(preview)).not.toContain('private-id');}
    expect(makeUgcIntakePreview(row,null).state).toBe('unavailable');
    const blocked=rows.map(r=>getUgcIntakeSourceReview(r.kind,r.sourceId)).find(r=>r&&!r.candidate)!;
    expect(makeUgcIntakePreview(blocked,null).state).toBe('source_only');
 });
});
