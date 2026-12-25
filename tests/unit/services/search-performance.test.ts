import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';

const mocks = vi.hoisted(() => ({
    collegeSnapshot: vi.fn(), courseSnapshot: vi.fn(), synonymSnapshot: vi.fn(),
    nativeCollege: vi.fn(), nativeCourse: vi.fn(), nativeSynonyms: vi.fn(),
    cache: new Map<string, Promise<unknown>>(),
    cacheCalls: [] as {key: string; args: unknown[]}[],
    cacheTags: [] as string[][],
}));
vi.mock('next/cache', () => ({
    unstable_cache: (load: (...args: unknown[]) => Promise<unknown>, keys: string[], options: {tags: string[]}) => {
        mocks.cacheTags.push(options.tags);
        return (...args: unknown[]) => {
            const key = JSON.stringify([keys, args]);
            mocks.cacheCalls.push({key, args});
            let pending = mocks.cache.get(key);
            if (!pending) {
                pending = load(...args);
                mocks.cache.set(key, pending);
                void pending.catch(() => { if (mocks.cache.get(key) === pending) mocks.cache.delete(key); });
            }
            return pending;
        };
    },
}));
vi.mock('@/db/repositories/system.repository', () => ({
    listSearchSynonymCandidates: mocks.synonymSnapshot,
    findSynonymsForTerm: mocks.nativeSynonyms,
    createSearchQuery: vi.fn(), listAllSynonyms: vi.fn(), listRecentSearchQueries: vi.fn(),
}));
vi.mock('@/db/repositories/college.repository', () => ({
    listCollegeSearchCandidates: mocks.collegeSnapshot, collegeAutocomplete: mocks.nativeCollege,
}));
vi.mock('@/db/repositories/course.repository', () => ({
    listCourseSearchCandidates: mocks.courseSnapshot, courseAutocomplete: mocks.nativeCourse,
}));
import { globalSearch } from '@/services/search.service';

const delhi = { _id: 'delhi', slug: 'iit-delhi', name: 'Indian Institute of Technology Delhi', cityName: 'Delhi' };
const bombay = { _id: 'bombay', slug: 'iit-bombay', name: 'Indian Institute of Technology Bombay', cityName: 'Mumbai' };
const mba = { _id: 'mba', slug: 'mba', name: 'Master of Business Administration', shortName: 'MBA' };

function gate<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => { resolve = done; });
    return { promise, resolve };
}

beforeEach(() => {
    mocks.cache.clear();
    mocks.cacheCalls.length = 0;
    vi.resetAllMocks();
    mocks.collegeSnapshot.mockResolvedValue([delhi, bombay]);
    mocks.courseSnapshot.mockResolvedValue([mba]);
    mocks.synonymSnapshot.mockResolvedValue([]);
    mocks.nativeCollege.mockResolvedValue([]);
    mocks.nativeCourse.mockResolvedValue([]);
    mocks.nativeSynonyms.mockResolvedValue([]);
});

describe('fixed-key public search snapshots', () => {
    it('starts the independent cold catalogue and synonym reads concurrently', async () => {
        const colleges = gate<typeof delhi[]>();
        const courses = gate<typeof mba[]>();
        const synonyms = gate<unknown[]>();
        mocks.collegeSnapshot.mockReturnValue(colleges.promise);
        mocks.courseSnapshot.mockReturnValue(courses.promise);
        mocks.synonymSnapshot.mockReturnValue(synonyms.promise);

        const request = globalSearch('IIT Delhi', {types:['college','course']});
        await vi.waitFor(() => {
            expect(mocks.collegeSnapshot).toHaveBeenCalledExactlyOnceWith(401);
            expect(mocks.courseSnapshot).toHaveBeenCalledExactlyOnceWith(401);
            expect(mocks.synonymSnapshot).toHaveBeenCalledExactlyOnceWith(201);
        });
        colleges.resolve([delhi]);
        courses.resolve([mba]);
        synonyms.resolve([]);
        const result = await request;
        expect(result.groups[0]?.hits[0]?.url).toBe('/colleges/iit-delhi');
        expect(mocks.nativeCollege).not.toHaveBeenCalled();
    });

    it('reuses public candidates for distinct terms without caching query text or reading unrelated types', async () => {
        const first = await globalSearch('IIT Delhi', {types:['college']});
        const second = await globalSearch('IIT Mumbai', {types:['college']});
        const arbitrary = await globalSearch('personal@example.org', {types:['college']});
        expect(first.groups[0]?.hits[0]?.url).toBe('/colleges/iit-delhi');
        expect(second.groups[0]?.hits[0]?.url).toBe('/colleges/iit-bombay');
        expect(arbitrary.total).toBe(0);
        expect(mocks.collegeSnapshot).toHaveBeenCalledTimes(1);
        expect(mocks.synonymSnapshot).toHaveBeenCalledTimes(1);
        expect(mocks.courseSnapshot).not.toHaveBeenCalled();
        expect(mocks.nativeCollege).not.toHaveBeenCalled();
        expect(mocks.cacheCalls.every(({args}) => args.length === 0)).toBe(true);
        expect(JSON.stringify(mocks.cacheCalls)).not.toContain('personal@example.org');
        expect(mocks.cacheTags).toContainEqual(['colleges']);
        expect(mocks.cacheTags).toContainEqual(['courses']);
    });

    it('falls back to native full scoped matching when catalogue or rule bounds are exceeded', async () => {
        mocks.collegeSnapshot.mockResolvedValue(Array.from({length:401}, (_, i) => ({...delhi, _id: String(i)})));
        mocks.synonymSnapshot.mockResolvedValue(Array.from({length:201}, () => ({term:'other', synonyms:[]})));
        mocks.nativeSynonyms.mockResolvedValue([{_id:'rule', term:'IIT Delhi', synonyms:['Delhi IIT']}]);
        mocks.nativeCollege.mockResolvedValue([delhi]);
        const result = await globalSearch('IIT Delhi', {types:['college']});
        expect(mocks.nativeSynonyms).toHaveBeenCalledExactlyOnceWith('iit delhi', 5);
        expect(mocks.nativeCollege).toHaveBeenCalledExactlyOnceWith(['iit delhi','delhi iit'], 5);
        expect(result.groups[0]?.hits[0]?.url).toBe('/colleges/iit-delhi');
    });

    it('keeps admin synonym matching, scoped safe promotion and result ranking', async () => {
        mocks.synonymSnapshot.mockResolvedValue([
            {_id:'r1', term:'delhi tech', synonyms:['iit delhi'], promotedEntityType:'college', promotedLabel:'Official catalogue entry', promotedUrl:'/colleges/iit-delhi'},
            {_id:'r2', term:'delhi tech', synonyms:[], promotedEntityType:'course', promotedLabel:'Other entity', promotedUrl:'/courses/mba'},
        ]);
        const result = await globalSearch('delhi tech', {types:['college']});
        expect(result.total).toBe(1);
        expect(result.groups[0]?.label).toBe('Colleges');
        expect(result.groups[0]?.hits[0]?.label).toBe(delhi.name);
        expect(result.groups[0]?.hits[0]?.promoted).toBeUndefined();
        expect(result.groups[0]?.hits[0]?.url).toBe('/colleges/iit-delhi');
        expect(mocks.nativeSynonyms).not.toHaveBeenCalled();
    });

    it('withholds unsafe private promotion destinations while retaining distinct public editor suggestions', async () => {
        mocks.synonymSnapshot.mockResolvedValue([
            {_id:'r1',term:'iit delhi',synonyms:[],promotedEntityType:'college',promotedLabel:'Hidden route',promotedUrl:'/dashboard/profile'},
            {_id:'r2',term:'iit delhi',synonyms:[],promotedEntityType:'college',promotedLabel:'Useful guide',promotedUrl:'/institution-verification'},
        ]);
        const result = await globalSearch('IIT Delhi',{types:['college']});
        expect(result.groups[0]?.hits.map(hit=>hit.url)).toEqual(['/institution-verification']);
        expect(result.groups[1]?.hits.map(hit=>hit.url)).toEqual(['/colleges/iit-delhi']);
        expect(result.total).toBe(2);
    });

    it('reports an outage rather than caching a falsely empty catalogue and retries the next request', async () => {
        mocks.collegeSnapshot.mockImplementationOnce(async () => {
            markReadFailure();
            return [];
        });
        const failed = await globalSearch('IIT Delhi', {types:['college']});
        expect(failed).toMatchObject({unavailable:true,total:0});
        const recovered = await globalSearch('IIT Delhi', {types:['college']});
        expect(recovered.unavailable).toBeUndefined();
        expect(recovered.groups[0]?.hits[0]?.url).toBe('/colleges/iit-delhi');
        expect(mocks.collegeSnapshot).toHaveBeenCalledTimes(2);
    });

    it('does not persist overlarge projected rows even if the count is below the cap', async () => {
        mocks.collegeSnapshot.mockResolvedValue([{...delhi, name:'a'.repeat(530_000)}]);
        mocks.nativeCollege.mockResolvedValue([delhi]);
        const result = await globalSearch('IIT Delhi', {types:['college']});
        expect(mocks.nativeCollege).toHaveBeenCalledTimes(1);
        expect(result.groups[0]?.hits[0]?.url).toBe('/colleges/iit-delhi');
    });
});
