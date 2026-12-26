import { describe,expect,it } from 'vitest';
import { resourceAccess, resourceAccessLabel, resourceAssetHref, validResourceSlug } from '@/lib/resource-access';
import { publicSearchResultHref } from '@/lib/search-results-presentation';
describe('resource access policy',()=>{
    it('fails closed on absent flags, paid flags regardless of price, and malformed values',()=>{
        expect(resourceAccess({isFree:true,requiresLogin:false})).toBe('public');
        expect(resourceAccess({isFree:true,requiresLogin:true})).toBe('login');
        expect(resourceAccess({isFree:false,requiresLogin:false})).toBe('paid');
        expect(resourceAccess({isFree:true})).toBe('unknown');
        expect(resourceAccess({requiresLogin:false})).toBe('unknown');
        expect(resourceAccess({isFree:[true],requiresLogin:false})).toBe('unknown');
        expect(resourceAccessLabel({isFree:false,price:0})).toBe('Paid · price not confirmed');
        expect(resourceAccessLabel({isFree:false})).toBe('Paid · price not confirmed');
        expect(resourceAccessLabel({isFree:false,price:550})).toBe('Paid · recorded price ₹550');
    });
    it('treats any issuer marker as non-entitled even with contradictory legacy access flags',()=>{
        expect(resourceAccess({isFree:true,requiresLogin:false,officialReference:undefined})).toBe('public');
        for(const officialReference of [{sourceId:'known'}, {}, false, 'bad', null]) {
            expect(resourceAccess({isFree:true,requiresLogin:false,officialReference})).toBe('unknown');
            expect(resourceAccess({isFree:true,requiresLogin:true,officialReference})).toBe('unknown');
            expect(resourceAccessLabel({isFree:false,price:500,officialReference})).toBe('Access terms not recorded');
        }
    });
    it('accepts HTTPS and explicitly local files only, rejects credentials and non-web schemes',()=>{
        expect(resourceAssetHref('/uploads/paper.pdf',true)).toBe('/uploads/paper.pdf');
        expect(resourceAssetHref('/uploads/paper.pdf')).toBeNull();
        expect(resourceAssetHref('https://issuer.example/paper.pdf')).toBe('https://issuer.example/paper.pdf');
        for(const value of ['#file','?file=1','//unsafe.test/paper.pdf','javascript:alert(1)','https://user:pw@issuer.example/file','http://issuer.example/file','https://issuer.example:8080/file'])expect(resourceAssetHref(value,true)).toBeNull();
    });
    it('protects authored/promoted search links to the access utility and rejects malformed slugs',()=>{
        expect(validResourceSlug('jee-main-paper')).toBe(true);
        for(const value of ['../admin','%2Fadmin','foo?bar=1','Foo',''])expect(validResourceSlug(value)).toBe(false);
        for(const path of ['/resource-access/foo','/%72esource-access/foo','/foo/../resource-access/foo'])expect(publicSearchResultHref(path)).toBeNull();
    });
});
