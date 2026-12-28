import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import '@/db/models';
import { College, CollegeCourse } from '@/db/models/college.model';
import { Course } from '@/db/models/course.model';
import { distinctOfferedCourseIds, listColleges } from '@/db/repositories/college.repository';
import { listDegreeFamilyDirectoryCounts } from '@/db/repositories/course-directory-membership.repository';
import { getVerifiedBTechMembershipCandidates, matchJoSaaBTechProgrammes } from '@/lib/josaa-btech-programme-membership';
import { DEGREE_FAMILIES } from '@/lib/course-degree-family';

const engineering=DEGREE_FAMILIES.find(f=>f.root.slug==='b-tech')!;
const mba=DEGREE_FAMILIES.find(f=>f.root.slug==='mba')!;
const stateA=new Types.ObjectId(),stateB=new Types.ObjectId(),city=new Types.ObjectId(),cat=new Types.ObjectId();
type CanonicalDescriptor = typeof engineering.root;
async function course(descriptor:CanonicalDescriptor,overrides:Record<string,unknown>={}){
    return Course.create({name:descriptor.name,slug:descriptor.slug,level:descriptor.level,categoryName:descriptor.categoryName,category:cat,
        durationMonths:descriptor.level==='Undergraduate'?48:24,durationLabel:'Recorded duration',status:'published',isDeleted:false,...overrides});
}
async function college(name:string,slug:string,overrides:Record<string,unknown>={}){
    return College.create({name,slug,state:stateA,stateName:'Delhi',city,cityName:'New Delhi',ownership:'Government',status:'published',isDeleted:false,...overrides});
}
async function relation(c:Awaited<ReturnType<typeof college>>,p:Awaited<ReturnType<typeof course>>,overrides:Record<string,unknown>={}){
    return CollegeCourse.create({college:c._id,collegeName:c.name,collegeSlug:c.slug,course:p._id,courseName:p.name,level:p.level,durationLabel:p.durationLabel,status:'active',...overrides});
}
type Candidate = ReturnType<typeof getVerifiedBTechMembershipCandidates>[number];
async function exactSourceCollege(c:Candidate,slug:string,overrides:Record<string,unknown>={}){
    return college(c.name,slug,{cityName:c.city,stateName:c.state,ownership:c.ownership,contact:{website:c.officialWebsite},
        dataSourceNote:'Reviewed institutional identity '+c.exactSourceMarker, ...overrides});
}

describe('degree-family directory memberships — real MongoDB',()=>{
    it('unifies distinct active specialised relations and exact historical JoSAA references, without denormalised, stale, other-award or inactive rows',async()=>{
        const root=await course(engineering.root);
        const cse=await course(engineering.members.find(m=>m.slug==='b-tech-cse')!);
        const aero=await course(engineering.members.find(m=>m.slug==='b-tech-aerospace')!);
        const deleted=await course(engineering.members.find(m=>m.slug==='b-tech-civil')!,{isDeleted:true});
        const mismatched=await course(engineering.members.find(m=>m.slug==='b-tech-mechanical')!,{name:'Bachelor of Engineering (Mechanical)'});
        const integrated=await course({slug:'b-tech-m-tech',name:'B.Tech + M.Tech',categoryName:'Engineering',level:'Integrated',relationNames:[]});
        const be=await course({slug:'b-e',name:'Bachelor of Engineering',categoryName:'Engineering',level:'Undergraduate',relationNames:[]});
        const [sourceA,sourceB,sourceC,sourceD,sourceE,sourceF,sourceG]=getVerifiedBTechMembershipCandidates();
        const active1=await exactSourceCollege(sourceA!,'alpha-active');
        const active2=await college('Zeta College','zeta-active',{state:stateB,ownership:'Private'});
        await relation(active1,cse,{courseName:'B.Tech. in Computer Science and Engineering'});
        await relation(active1,aero);
        await relation(active2,aero);
        // The first may also match source evidence, but active relation wins.
        const sourceOnly=await exactSourceCollege(sourceB!,'source-only');
        const suppressed=await exactSourceCollege(sourceC!,'suppressed');
        await relation(suppressed,cse,{status:'inactive'});
        const stale=await exactSourceCollege(sourceD!,'stale');
        await relation(stale,cse,{collegeName:'Different college'});
        await exactSourceCollege(sourceE!,'wrong-source',{dataSourceNote:'An unreviewed profile'});
        await exactSourceCollege(sourceF!,'wrong-website',{contact:{website:'https://wrong.example/'}});
        await exactSourceCollege(sourceG!,'draft-source',{status:'draft'});
        await college('Denormalized-only','denorm',{courses:[root._id,cse._id]});
        await relation(await college('Inactive only','inactive'),cse,{status:'inactive'});
        await relation(await college('Wrong degree','wrong-degree'),cse,{courseName:'Integrated B.Tech and M.Tech'});
        await relation(await college('Wrong level','wrong-level'),cse,{level:'Integrated'});
        await relation(await college('Deleted course provider','deleted-course'),deleted);
        await relation(await college('Renamed course provider','renamed-course'),mismatched);
        await relation(await college('Integrated provider','integrated'),integrated);
        await relation(await college('BE provider','be'),be);
        await relation(await college('Draft provider','draft',{status:'draft'}),cse);
        await relation(await college('Deleted provider','deleted',{isDeleted:true}),cse);
        await relation(await college('Direct wrong award','root-wrong-award'),root,{courseName:'Bachelor of Engineering'});
        const result=await listColleges({courseId:String(root._id),sort:'name-asc'});
        expect(result.total).toBe(3);
        expect(result.items.map(r=>r.slug).sort()).toEqual(['alpha-active','source-only','zeta-active']);
        expect(result.items.find(r=>r.slug==='alpha-active')?.courseDirectoryEvidence).toEqual({kind:'active-programme'});
        expect(result.items.find(r=>r.slug==='source-only')?.courseDirectoryEvidence).toEqual({kind:'official-josaa-reference',sourceUrl:sourceB!.sourceUrl,programmeCount:sourceB!.programmeCount,cycle:'2026–27'});
        expect(String(result.items.find(r=>r.slug==='source-only')?._id)).toBe(String(sourceOnly._id));
        // Counts and page results use the same casts, ownership, text and dedup.
        const pages=await Promise.all([1,2,3].map(page=>listColleges({courseId:String(root._id),sort:'name-asc',page,pageSize:1})));
        expect(pages.every(p=>p.total===3&&p.totalPages===3&&p.items.length===1)).toBe(true);
        expect(new Set(pages.map(p=>String(p.items[0]!._id))).size).toBe(3);
        const filtered=await listColleges({courseId:String(root._id),stateId:String(stateB),ownership:['Private'],q:'Zeta'});
        expect(filtered.total).toBe(1);expect(filtered.items[0]?.slug).toBe('zeta-active');
        expect((await listColleges({courseId:String(root._id),stateId:'bad'})).total).toBe(0);
        const exact=await listColleges({courseId:String(cse._id)});
        expect(exact.total).toBe(2); // exact course retains active, exact-level administrative relation even if family admission is excluded by reviewed title.
        expect(exact.items.map(r=>r.slug).sort()).toEqual(['alpha-active','wrong-degree']);
        const counts=await listDegreeFamilyDirectoryCounts();
        expect(counts.find(c=>c.rootId===String(root._id))).toMatchObject({total:3,active:2,officialReferences:1,label:'B.Tech'});
        const offered=(await distinctOfferedCourseIds()).map(String);
        expect(offered).toContain(String(root._id));expect(offered).toContain(String(cse._id));
        expect(offered).not.toContain(String(deleted._id));
    });
    it('matches the exact historical importer comma marker in list, card and counts without weakening provenance',async()=>{
        const root=await course(engineering.root);
        const candidates=getVerifiedBTechMembershipCandidates();
        const ranked=candidates.filter(c=>c.exactSourceMarker.startsWith('('+c.sourceId+'): '));
        const government=candidates.filter(c=>c.exactSourceMarker.startsWith('Official institution identity'));
        const legacy=ranked.find(c=>c.sourceId==='IR-E-U-0306')!;
        const [modern,embedded,spoof,demo,badWebsite,badCity,badOwner,badName,badArray]=ranked.filter(c=>c!==legacy);
        const [issuer,issuerSpoof]=government;
        const legacyNote='Identity and website reviewed; NIRF 2025 Engineering rank #3 ('+legacy.sourceId+'), '+legacy!.exactSourceMarker.split(': ')[1]+' Other profile metrics not verified.';
        const current=await exactSourceCollege(legacy!,'legacy-comma',{dataSourceNote:legacyNote});
        const modernRow=await exactSourceCollege(modern!,'modern-colon');
        const official=await exactSourceCollege(issuer!,'issuer-exact');
        const negatives=await Promise.all([
            exactSourceCollege(embedded!,'embedded-marker',{dataSourceNote:'Spoof'+embedded!.exactSourceMarker}),
            exactSourceCollege(spoof!,'spoof-url',{dataSourceNote:'Reviewed '+spoof!.exactSourceMarker+'evil.example'}),
            exactSourceCollege(demo!,'demo-source',{dataSourceNote:'Illustrative sample '+demo!.exactSourceMarker}),
            exactSourceCollege(badWebsite!,'legacy-wrong-website',{contact:{website:'https://wrong.example/'}}),
            exactSourceCollege(badCity!,'legacy-wrong-city',{cityName:'Other campus'}),
            exactSourceCollege(badOwner!,'legacy-wrong-owner',{ownership:'Private'}),
            exactSourceCollege(badName!,'legacy-wrong-name',{name:badName!.name+' Campus'}),
            exactSourceCollege(issuerSpoof!,'issuer-comma',{dataSourceNote:issuerSpoof!.exactSourceMarker.replace('): ', '), ')}),
        ]);
        const malformed=await exactSourceCollege(badArray!,'malformed-array');
        await College.collection.updateOne({_id:malformed._id},{$set:{dataSourceNote:[malformed.dataSourceNote]} as never});
        expect(matchJoSaaBTechProgrammes({...malformed.toObject(),dataSourceNote:[malformed.dataSourceNote] as unknown as string})).toBeNull();
        for(const row of [current,modernRow,official])expect(matchJoSaaBTechProgrammes(row.toObject())).not.toBeNull();
        for(const row of negatives)expect(matchJoSaaBTechProgrammes(row.toObject())).toBeNull();
        const result=await listColleges({courseId:String(root._id),sort:'name-asc'});
        expect(result.total).toBe(3);
        expect(result.items.map(r=>r.slug).sort()).toEqual(['issuer-exact','legacy-comma','modern-colon']);
        expect(result.items.find(r=>r.slug==='legacy-comma')?.courseDirectoryEvidence).toEqual({kind:'official-josaa-reference',sourceUrl:legacy!.sourceUrl,programmeCount:legacy!.programmeCount,cycle:'2026–27'});
        expect((await listDegreeFamilyDirectoryCounts()).find(c=>c.rootId===String(root._id))).toMatchObject({total:3,active:0,officialReferences:3});
    });
    it('excludes malformed array identities from directory results, family counts and offered routes before pagination',async()=>{
        const root=await course(mba.root);
        const member=await course(mba.members.find(m=>m.slug==='mba-abm')!);
        const valid=await college('Valid scalar college','valid-scalar');
        await relation(valid,member);
        const legacy=await college('Legacy missing deletion marker','legacy-scalar');
        await relation(legacy,member);
        await College.collection.updateOne({_id:legacy._id},{$unset:{isDeleted:''}});
        await Course.collection.updateOne({_id:member._id},{$unset:{isDeleted:''}});
        const makeMalformed=async (slug:string,change:(collegeId:Types.ObjectId)=>Record<string,unknown>)=>{
            const c=await college('Malformed '+slug,slug);
            const r=await relation(c,member);
            await CollegeCourse.collection.updateOne({_id:r._id},{$set:change(c._id) as never});
        };
        await makeMalformed('array-college',id=>({college:[id]}));
        await makeMalformed('array-course',()=>({course:[member._id]}));
        await makeMalformed('array-status',()=>({status:['active']}));
        await makeMalformed('array-level',()=>({level:[member.level]}));
        await makeMalformed('array-course-name',()=>({courseName:[member.name]}));
        const invalidCollege=await college('Malformed public status','array-college-status');
        await relation(invalidCollege,member);
        // Existing compound multikey indexes reject parallel arrays. Remove
        // optional fixture arrays so this single malformed status remains representable.
        await College.collection.updateOne({_id:invalidCollege._id},{$set:{status:['published']} as never,$unset:{examsAccepted:'',courses:'',categories:''}});
        const malformedDelete=await college('Malformed deletion flag','array-deletion-flag');
        await relation(malformedDelete,member);
        await College.collection.updateOne({_id:malformedDelete._id},{$set:{isDeleted:[false]} as never});
        for(const id of [root._id,member._id]){
            const listed=await listColleges({courseId:String(id),sort:'name-asc'});
            expect(listed.total).toBe(2);
            expect(listed.items.map(row=>row.slug).sort()).toEqual(['legacy-scalar','valid-scalar']);
            const pages=await Promise.all([1,2].map(page=>listColleges({courseId:String(id),sort:'name-asc',page,pageSize:1})));
            expect(pages.map(page=>page.total)).toEqual([2,2]);
            expect(new Set(pages.flatMap(page=>page.items.map(row=>row.slug)))).toEqual(new Set(['legacy-scalar','valid-scalar']));
        }
        expect((await listDegreeFamilyDirectoryCounts()).find(row=>row.rootId===String(root._id))).toMatchObject({active:2,officialReferences:0,total:2});
        const scalarStandalone=await course({slug:'custom-scalar',name:'Custom Scalar Course',categoryName:'Management',level:'Postgraduate',relationNames:[]});
        await relation(await college('Scalar standalone provider','scalar-standalone'),scalarStandalone);
        const malformedStandalone=await course({slug:'custom-array',name:'Custom Array Course',categoryName:'Management',level:'Postgraduate',relationNames:[]});
        const badRelation=await relation(await college('Array standalone provider','array-standalone'),malformedStandalone);
        await CollegeCourse.collection.updateOne({_id:badRelation._id},{$set:{course:[malformedStandalone._id]} as never});
        expect((await listColleges({courseId:String(malformedStandalone._id)})).total).toBe(0);
        const malformedCourse=await course({slug:'invalid-canonical',name:'Invalid Canonical Status',categoryName:'Management',level:'Postgraduate',relationNames:[]});
        await relation(await college('Malformed canonical provider','malformed-canonical'),malformedCourse);
        await Course.collection.updateOne({_id:malformedCourse._id},{$set:{status:['published']} as never});
        expect((await listColleges({courseId:String(malformedCourse._id)})).total).toBe(0);
        const offered=(await distinctOfferedCourseIds()).map(String);
        expect(offered).toEqual(expect.arrayContaining([String(root._id),String(member._id),String(scalarStandalone._id)]));
        expect(offered).not.toContain(String(malformedStandalone._id));
        expect(offered).not.toContain(String(malformedCourse._id));
    });
    it('keeps MBA, PGDM and plain PGP distinct, and refuses a mislabeled generic parent',async()=>{
        const root=await course(mba.root);
        const mbaAbm=await course(mba.members.find(m=>m.slug==='mba-abm')!);
        const pgdm=await course({slug:'pgdm',name:'Post Graduate Diploma in Management',categoryName:'Management',level:'Postgraduate',relationNames:[]});
        const pgp=await course({slug:'pgp-management',name:'Post Graduate Programme in Management (PGP)',categoryName:'Management',level:'Postgraduate',relationNames:[]});
        await relation(await college('MBA institute','mba-active'),mbaAbm);
        await relation(await college('PGDM institute','pgdm-active'),pgdm);
        await relation(await college('PGP institute','pgp-active'),pgp);
        await relation(await college('Wrong MBA relation','mba-wrong'),root,{courseName:'Post Graduate Diploma in Management (PGDM)'});
        expect((await listColleges({courseId:String(root._id)})).items.map(r=>r.slug)).toEqual(['mba-active']);
        expect((await listDegreeFamilyDirectoryCounts()).find(row=>row.label==='MBA')).toMatchObject({active:1,officialReferences:0,total:1});
        await Course.updateOne({_id:root._id},{$set:{name:'Repurposed course'}});
        // A repurposed generic slug is no longer a reviewed family root.
        expect((await listColleges({courseId:String(root._id)})).items.map(r=>r.slug)).toEqual(['mba-wrong']);
        expect((await listDegreeFamilyDirectoryCounts()).find(row=>row.label==='MBA')).toBeUndefined();
    });
});
