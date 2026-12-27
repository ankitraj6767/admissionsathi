import { describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({find:vi.fn()}));
vi.mock('@/db/repositories/base.repository',()=>({findLean:mock.find,findOneLean:vi.fn(),countDocs:vi.fn(),paginate:vi.fn(),aggregateLean:vi.fn()}));
import { listRecentSearchQueries,listAllSynonyms } from '@/db/repositories/system.repository';
import { SearchQuery,SearchSynonym } from '@/db/models/system.model';
describe('admin search insight read minimization',()=>{
    it('reads only anonymous display fields and leaves arbitrary historical term normalization to the existing allowlist',async()=>{
        mock.find.mockResolvedValue([]);
        await listRecentSearchQueries(20);
        expect(mock.find).toHaveBeenLastCalledWith(SearchQuery,{},{
            sort:{createdAt:-1},limit:20,
            projection:{_id:1,term:1,resultCount:1,zeroResults:1,createdAt:1},
        });
    });
    it('retains every synonym status while omitting editor and promoted target IDs',async()=>{
        mock.find.mockResolvedValue([]);
        await listAllSynonyms(50);
        expect(mock.find).toHaveBeenLastCalledWith(SearchSynonym,{},{
            sort:{term:1},limit:50,
            projection:{_id:1,term:1,synonyms:1,promotedLabel:1,promotedUrl:1},
        });
    });
});
