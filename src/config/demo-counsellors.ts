import 'server-only';
import { COUNSELLOR_SEEDS } from '@/db/seeds/data/people-content.data';

/**
 * The ten original demonstration profiles are known by the seed code, not by
 * their names or email domain. Require the exact seeded identity, generated bio,
 * experience, languages/specialisations/qualifications and rating signature.
 * A nonmatching edited/new real profile is not inferred to be a demo.
 *
 * Use the predicate before projection/pagination and in operational accepting
 * staff queries. Never delete or expose these underlying contact fields.
 */
export const DEMO_COUNSELLOR_FINGERPRINTS=COUNSELLOR_SEEDS.map(seed=>({
    slug:seed.slug,
    name:seed.name,
    email:seed.email,
    designation:seed.designation,
    bio:`${seed.name} is a ${seed.designation.toLowerCase()} with ${seed.experienceYears} years of experience helping students with ${seed.specializations.join(', ').toLowerCase()}.`,
    experienceYears:seed.experienceYears,
    languages:[...seed.languages],
    specializations:[...seed.specializations],
    qualifications:[...seed.qualifications],
    'rating.average':seed.rating,
    'rating.count':seed.ratingCount,
}));
export const EXCLUDE_DEMO_COUNSELLORS={$nor:DEMO_COUNSELLOR_FINGERPRINTS};

function exactValues(value:unknown,expected:unknown):boolean {
    if(Array.isArray(expected))return Array.isArray(value)&&value.length===expected.length&&expected.every((item,index)=>item===value[index]);
    return value===expected;
}

/** For an already available complete internal row only. Public projections
 * intentionally omit identity fields and must use the database predicate. */
export function isExactDemoCounsellor(value:unknown):boolean {
    if(!value||typeof value!=='object')return false;
    const row=value as Record<string,unknown>;
    const rating=row.rating&&typeof row.rating==='object'?row.rating as Record<string,unknown>:undefined;
    return DEMO_COUNSELLOR_FINGERPRINTS.some(fingerprint=>Object.entries(fingerprint).every(([key,expected])=>{
        const actual=key==='rating.average'?rating?.average:key==='rating.count'?rating?.count:row[key];
        return exactValues(actual,expected);
    }));
}
