import { describe,expect,it } from 'vitest';
import { safeAuthCallbackRedirect,safeLoginReturn } from '@/lib/auth/login-return';
import { authConfig } from '@/lib/auth/auth.config';
import { ADMIN_NAV } from '@/config/admin-nav';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
describe('strict login route resume',()=>{
    it.each([
        undefined,null,['/dashboard'],'https://evil.example.com','//evil.example.com','/\\evil.example.com','javascript:alert(1)','data:text/html,evil',
        '/%2Fevil.example.com','/%252Fevil.example.com','/dashboard/%2e%2e/admin','/dashboard/../admin','/dashboard//profile',
        '/dashboard/%5Cevil','/dashboard%00','/dashboardx','/adminx','/api/auth/signout','/_next/static','/login','/signup',
        '/reset-password#token=secret','/verify-email#token=secret','/newsletter/confirm#token=secret','/redirect?url=https://evil.example.com',
        '/resource-access/../private','/admin/not-a-route','/admin/leads/attacker','/dashboard/profile?foo=\\evil',
        '/unknown-public-page','/dashboard/profile'+'x'.repeat(3000),
    ])('rejects unsafe or unknown return %j',value=>expect(safeLoginReturn(value)).toBe('/account'));
    it('preserves actual known account/admin/public routes without carrying arbitrary query or tokens',()=>{
        for(const path of ['/','/account','/dashboard','/dashboard/comparison-shares','/dashboard/profile','/dashboard/loans','/education-loans/calculator','/resource-access/current-resource','/admin','/admin/leads/new','/admin/leads/507f1f77bcf86cd799439011','/admin/programmes/507f1f77bcf86cd799439011'])expect(safeLoginReturn(path)).toBe(path);
        for(const item of ADMIN_NAV.flatMap(group=>group.items))expect(safeLoginReturn(item.href)).toBe(item.href);
        for(const resource of Object.keys(ADMIN_RESOURCES))expect(safeLoginReturn('/admin/'+resource)).toBe('/admin/'+resource);
        expect(safeLoginReturn('/dashboard/saved?page=02&token=secret')).toBe('/dashboard/saved?page=2');
        expect(safeLoginReturn('/dashboard/notifications?view=unread&page=3&email=private%40example.com')).toBe('/dashboard/notifications?view=unread&page=3');
        expect(safeLoginReturn('/dashboard/loans?scenarios=2&enquiries=3&amount=999999#loan-enquiries')).toBe('/dashboard/loans?scenarios=2&enquiries=3#loan-enquiries');
        expect(safeLoginReturn('/dashboard/profile?callbackUrl=https://evil.com#notification-preferences')).toBe('/dashboard/profile#notification-preferences');
        expect(safeLoginReturn('/dashboard/profile#token=veryprivate')).toBe('/dashboard/profile');
        expect(safeLoginReturn('/admin/leads?q=Private+Student&phone=9876543210&page=2')).toBe('/admin/leads?page=2');
        expect(safeLoginReturn('/dashboard/saved?page=2&page=3')).toBe('/dashboard/saved');
    });
    it('retains exact selected public colleges, never bearer share token or freeform data',()=>{
        expect(safeLoginReturn('/compare-colleges?colleges=first,second&share=PRIVATE_TOKEN&title=PII')).toBe('/compare-colleges?colleges=first,second');
        expect(safeLoginReturn('/compare-colleges?slugs=first&slugs=second')).toBe('/compare-colleges?colleges=first,second');
        for(const query of ['share=PRIVATE_TOKEN','colleges=first,first','colleges=first,../admin','colleges=first,SECOND','colleges=first&slugs=other','colleges=a,b,c,d,e'])expect(safeLoginReturn('/compare-colleges?'+query)).toBe('/compare-colleges');
    });
    it('resumes only the exact exam source-review route without triggering a stored-data check or carrying custom input',()=>{
        expect(safeLoginReturn('/admin/exams/source-review?check=1&q=PRIVATE&page=2')).toBe('/admin/exams/source-review?page=2');
        expect(safeLoginReturn('/admin/exams/source-review/anything')).toBe('/account');
    });
    it('resumes NMC reference review only at the exact source-only route',()=>{
        expect(safeLoginReturn('/admin/programmes/coverage/nmc-pg?check=1&profile=private')).toBe('/admin/programmes/coverage/nmc-pg');
        expect(safeLoginReturn('/admin/programmes/coverage/nmc-pg/other')).toBe('/account');
        expect(safeLoginReturn('/admin/catalogue-quality/evidence-requests?college=public-college&token=private')).toBe('/admin/catalogue-quality/evidence-requests');
        expect(safeLoginReturn('/admin/catalogue-quality/evidence-requests/other')).toBe('/account');
    });
    it('Auth.js post-auth callback rejects external/ambiguous origins and preserves explicit logout home',()=>{
        const base='https://actual-app.example.com';
        for(const input of ['https://evil.example.com/dashboard','//evil.example.com','/\\evil.example.com','javascript:alert(1)',base+'.evil.com/dashboard',base+'@evil.example.com/dashboard',base+'/dashboard/../api/auth/signout'])expect(safeAuthCallbackRedirect(input,base)).toBe(base+'/account');
        expect(safeAuthCallbackRedirect('/',base)).toBe(base+'/');
        expect(safeAuthCallbackRedirect(base,base)).toBe(base+'/');
        expect(safeAuthCallbackRedirect('/account',base)).toBe(base+'/account');
        expect(safeAuthCallbackRedirect(base+'/dashboard/profile#privacy-data',base)).toBe(base+'/dashboard/profile#privacy-data');
        expect(safeAuthCallbackRedirect(base+'/compare-colleges?colleges=a,b&share=SECRET',base)).toBe(base+'/compare-colleges?colleges=a,b');
        expect(safeAuthCallbackRedirect('/dashboard','javascript:alert(1)')).toBe('/account');
        expect(authConfig.callbacks.redirect({url:base+'/dashboard/loans?amount=secret',baseUrl:base})).toBe(base+'/dashboard/loans');
    });
});
