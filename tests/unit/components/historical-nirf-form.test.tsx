import { describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({options:vi.fn().mockResolvedValue([])}));
vi.mock('@/services/admin/crud.service',()=>({getReferenceOptions:mocks.options}));
vi.mock('@/components/admin/resource-form',()=>({ResourceForm:()=>null}));
import { ResourceFormLoader } from '@/components/admin/resource-form-loader';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { REVIEWED_COHORTS, expectedImportId } from '@/lib/admin/import-review';
const row=REVIEWED_COHORTS[0].institutions[0], id=expectedImportId('college:'+row.sourceId), rankId=expectedImportId('ranking:'+row.sourceId+':'+row.rankingYear);
const actor={id:'fixture',roles:['admin'],permissions:['college.read','college.update','ranking.manage'],name:'Staff',email:'staff@example.invalid'};
const note='Source ('+row.sourceId+'): '+row.rankingSource+'.';
describe('imported historical source editor affordances',()=>{
    it('shows imported rank/identity/source note read-only and avoids reference option reads or ID serialization',async()=>{
        const element=await ResourceFormLoader({resource:ADMIN_RESOURCES.colleges,actor,mode:'edit',docId:id,initialValues:{_id:id,name:row.name,ranking:{nirfCategory:row.rank,year:row.rankingYear},dataSourceNote:note,state:'private-state-ref',stateName:row.state,city:'private-city-ref',cityName:row.city},canDelete:true});
        const props=element.props;
        for(const name of ['ranking.nirfCategory','ranking.year','dataSourceNote','name','state','city'])expect(props.resource.fields.find((f:{name:string})=>f.name===name)).toMatchObject({readOnly:true});
        expect(props.initialValues).toMatchObject({ranking:{nirfCategory:row.rank,year:row.rankingYear},dataSourceNote:note,state:row.state,city:row.city});
        expect(JSON.stringify(props)).not.toContain('private-state-ref');
        expect(mocks.options).not.toHaveBeenCalled();
    });
    it('keeps manual ranks editable and allows correction controls for a mismatched canonical row',async()=>{
        const manual=await ResourceFormLoader({resource:ADMIN_RESOURCES.colleges,actor,mode:'edit',docId:'fixture',initialValues:{_id:'fixture',name:row.name},canDelete:true});
        expect(manual.props.resource.fields.find((f:{name:string})=>f.name==='ranking.nirfCategory')?.readOnly).not.toBe(true);
        const canonical={_id:rankId,publisher:'NIRF',year:row.rankingYear,categoryName:row.category,college:id,collegeName:row.name,rank:row.rank,score:row.score,sourceUrl:row.rankingSource,status:'active'};
        const exact=await ResourceFormLoader({resource:ADMIN_RESOURCES.rankings,actor,mode:'edit',docId:rankId,initialValues:canonical,canDelete:false});
        expect(exact.props.resource.fields.find((f:{name:string})=>f.name==='rank')?.readOnly).toBe(true);
        expect(exact.props.resource.fields.find((f:{name:string})=>f.name==='sourceNote')?.readOnly).not.toBe(true);
        const correction=await ResourceFormLoader({resource:ADMIN_RESOURCES.rankings,actor,mode:'edit',docId:rankId,initialValues:{...canonical,rank:row.rank+1},canDelete:false});
        expect(correction.props.resource.fields.find((f:{name:string})=>f.name==='rank')?.readOnly).not.toBe(true);
    });
});
