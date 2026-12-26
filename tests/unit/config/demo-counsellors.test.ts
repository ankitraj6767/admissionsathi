import {describe,expect,it} from 'vitest';
import {COUNSELLOR_SEEDS} from '@/db/seeds/data/people-content.data';
import {DEMO_COUNSELLOR_FINGERPRINTS,EXCLUDE_DEMO_COUNSELLORS,isExactDemoCounsellor} from '@/config/demo-counsellors';

const storedSeed=(seed:typeof COUNSELLOR_SEEDS[number])=>({
    slug:seed.slug,name:seed.name,email:seed.email,designation:seed.designation,
    bio:`${seed.name} is a ${seed.designation.toLowerCase()} with ${seed.experienceYears} years of experience helping students with ${seed.specializations.join(', ').toLowerCase()}.`,
    experienceYears:seed.experienceYears,languages:seed.languages,specializations:seed.specializations,qualifications:seed.qualifications,
    rating:{average:seed.rating,count:seed.ratingCount},status:'active',isAcceptingLeads:true,
});
describe('exact preventative demonstration counsellor filter',()=>{
    it('recognises all ten full original seed signatures and no names/domain rules',()=>{
        expect(DEMO_COUNSELLOR_FINGERPRINTS).toHaveLength(10);
        expect(EXCLUDE_DEMO_COUNSELLORS.$nor).toBe(DEMO_COUNSELLOR_FINGERPRINTS);
        for(const seed of COUNSELLOR_SEEDS){
            expect(isExactDemoCounsellor(storedSeed(seed))).toBe(true);
            const fingerprint=DEMO_COUNSELLOR_FINGERPRINTS.find(item=>item.slug===seed.slug)!;
            expect(fingerprint).toMatchObject({slug:seed.slug,name:seed.name,email:seed.email,designation:seed.designation,'rating.average':seed.rating,'rating.count':seed.ratingCount,bio:storedSeed(seed).bio,languages:seed.languages,specializations:seed.specializations,qualifications:seed.qualifications});
        }
    });
    it('preserves edited/nonmatching real profiles and refuses incomplete public projections',()=>{
        const row=storedSeed(COUNSELLOR_SEEDS[0]!);
        for(const edited of [
            {...row,email:'real-staff@admissionsathi.org'},
            {...row,bio:'New actual profile'},
            {...row,rating:{average:4.5,count:3}},
            {...row,specializations:['Different practice']},
            {...row,slug:'other-staff'},
            {...row,name:'Another staff member'},
            {slug:row.slug,name:row.name,rating:row.rating},
        ])expect(isExactDemoCounsellor(edited)).toBe(false);
        expect(isExactDemoCounsellor(null)).toBe(false);
    });
});
