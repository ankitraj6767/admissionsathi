import { describe, expect, it } from 'vitest';
import { boundedSearchTerms, catalogPatterns, catalogQuery, matchesCatalogTerm, rankCatalogCandidates } from '@/lib/catalog-search';

const delhi = { name: 'Indian Institute of Technology Delhi', cityName: 'New Delhi', stateName: 'Delhi', slug: 'iit-delhi' };
const bombay = { name: 'Indian Institute of Technology Bombay', cityName: 'Mumbai', stateName: 'Maharashtra', slug: 'iit-bombay' };
const bangalore = { name: 'Indian Institute of Management Bangalore', cityName: 'Bengaluru', slug: 'iim-bangalore' };
const bits = { name: 'Birla Institute of Technology  & Science -Pilani', cityName: 'Pilani' };
const pharmacy = { name: 'Bachelor of Pharmacy', shortName: 'B.Pharm', slug: 'b-pharm', categoryName: 'Pharmacy' };
const cse = { name: 'B.Tech Computer Science and Engineering', shortName: 'B.Tech CSE', slug: 'b-tech-cse' };

describe('Indian education search', () => {
    it('supports institutional acronyms, city variants and multiword concepts on one record', () => {
        expect(matchesCatalogTerm(delhi, 'IIT Delhi', 'college')).toBe(true);
        expect(matchesCatalogTerm(bombay, 'IIT Mumbai', 'college')).toBe(true);
        expect(matchesCatalogTerm(bangalore, 'IIM Bengaluru', 'college')).toBe(true);
        expect(matchesCatalogTerm(bits, 'BITS Pilani', 'college')).toBe(true);
        expect(matchesCatalogTerm(delhi, 'IIT Mumbai', 'college')).toBe(false);
        expect(matchesCatalogTerm(bangalore, 'IIT Bengaluru', 'college')).toBe(false);
    });
    it('supports Indian degree abbreviations without conflating different degrees or branches', () => {
        expect(matchesCatalogTerm(pharmacy, 'bpharm', 'course')).toBe(true);
        expect(matchesCatalogTerm(pharmacy, 'B.Pharma', 'course')).toBe(true);
        expect(matchesCatalogTerm(pharmacy, 'M Pharm', 'course')).toBe(false);
        expect(matchesCatalogTerm(cse, 'BTech CSE', 'course')).toBe(true);
        expect(matchesCatalogTerm(cse, 'B.Tech ECE', 'course')).toBe(false);
    });
    it('allows partial final words but not substring collisions for known acronyms', () => {
        expect(matchesCatalogTerm(delhi, 'IIT Del', 'college')).toBe(true);
        expect(matchesCatalogTerm({name:'Ambitious Institute'}, 'bits', 'college')).toBe(false);
    });
    it('bounds user input and admin synonyms, removes duplicates and rejects punctuation-only input', () => {
        expect(boundedSearchTerms(['CSE', 'cse', 'a', '.*', 'aa', 'bb', 'cc', 'dd', 'ee'])).toEqual(['CSE', 'aa', 'bb', 'cc', 'dd']);
        expect(catalogPatterns('.*', 'college')).toEqual([]);
        expect(catalogPatterns('one two three four five six seven eight nine ten eleven','college')).toEqual([]);
        expect(matchesCatalogTerm(delhi, '.*', 'college')).toBe(false);
        expect(matchesCatalogTerm(delhi, 'foo|bar','college')).toBe(false);
    });
    it('builds a single bounded OR of AND clauses for alternatives on searchable fields', () => {
        const query = catalogQuery(['IIT Delhi', 'Bombay'], 'college');
        expect(query.$or).toHaveLength(2);
        expect(query.$or[0]?.$and).toHaveLength(2);
        expect(query.$or[0]?.$and[0]?.$or.some((entry) => 'cityName' in entry)).toBe(true);
        expect(query.$or[1]?.$and[0]?.$or.some((entry) => entry.name?.test('Mumbai'))).toBe(true);
    });
    it('ranks exact names and alternate terms above location-only matches; drops nonmatching candidates', () => {
        const direct = { ...delhi, name: 'IIT Delhi' };
        const rows = [{ name: 'Other College', cityName: 'Delhi', slug: 'other' }, bombay, delhi, direct];
        expect(rankCatalogCandidates(rows, ['IIT Delhi', 'Mumbai'], 'college', 3)).toEqual([direct, delhi, bombay]);
        expect(rankCatalogCandidates(rows, ['IIT Delhi'], 'college', 1)).toEqual([direct]);
    });
});
