import { describe, expect, it, vi } from 'vitest';
const reads=vi.hoisted(()=>({find:vi.fn(async()=>[]),aggregate:vi.fn(async()=>[])}));
vi.mock('@/db/repositories/base.repository',()=>({findLean:reads.find,findOneLean:vi.fn(),countDocs:vi.fn(),paginate:vi.fn(),listSlugRows:vi.fn(),aggregateLean:reads.aggregate}));
import { listExamDates } from '@/db/repositories/exam.repository';
import { listHomeDateCards } from '@/db/repositories/home-card.repository';
describe('event evidence projections',()=>{
    it('excludes private editor note while preserving source URL and checked date for public event cards',async()=>{
        await listExamDates('000000000000000000000001',2028);
        await listHomeDateCards(4);
        const calls=reads.find.mock.calls as unknown as Array<[unknown,unknown,{projection:Record<string,number>}]>;
        expect(calls[0][2].projection).toEqual({sourceNote:0});
        const aggregates=reads.aggregate.mock.calls as unknown as Array<[unknown,Array<{ $project?:Record<string,number> }>]>;
        const projection=aggregates[0][1].at(-1)?.$project;
        expect(projection).toMatchObject({sourceUrl:1,sourceRetrievedAt:1});
        expect(projection).not.toHaveProperty('sourceNote');
        expect(projection).not.toHaveProperty('publicParent');
    });
});
