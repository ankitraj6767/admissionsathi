import {expect,test} from '@playwright/test';
const groups:{route:string;form:string;result:string;query:Record<string,string>;next:Record<string,string>}[]=[
 {route:'/official-technical-course-nomenclature',form:'Search technical course nomenclature',result:'#technical-results',query:{q:'Civil',section:'11.3'},next:{q:'Civil',section:'11.1'}},
 {route:'/official-medical-pg-programmes',form:'Search official NMC postgraduate matrix',result:'#nmc-pg-results',query:{q:'general medicine',state:'Tamil Nadu',type:'Broad Speciality'},next:{q:'MD',state:'Tamil Nadu',type:'Broad Speciality'}},
];
for(const t of groups)test(`${t.route} keeps source result controls in sync with navigation`,async({page})=>{
 const query=new URLSearchParams(t.query);
 await page.goto(t.route+'?'+query,{waitUntil:'domcontentloaded'});
 const form=page.getByRole('search',{name:t.form}),status=page.locator(`section[aria-labelledby="${t.result.slice(1)}"] [role="status"]`);
 const controls=async()=>Object.fromEntries(Object.keys(t.query).map(k=>[k,form.locator(`[name=${k}]`)]));
 const check=async(v:Record<string,string>)=>{for(const [k,input] of Object.entries(await controls()))await expect(input).toHaveValue(v[k]??'')};
 await check(t.query);const filtered=await status.innerText();
 await form.getByRole('link',{name:'Clear filters'}).click();await expect(status).not.toHaveText(filtered);await check({});const all=await status.innerText();
 await page.goBack({waitUntil:'domcontentloaded'});await expect(status).toHaveText(filtered);await check(t.query);
 await page.goForward({waitUntil:'domcontentloaded'});await expect(status).toHaveText(all);await check({});
 for(const [k,v] of Object.entries(t.next)){if(k==='q')await form.locator('[name=q]').fill(v);else await form.locator(`[name=${k}]`).selectOption(v);}
 await form.locator('[name=q]').press('Enter');await page.waitForURL(u=>Object.entries(t.next).every(([k,v])=>u.searchParams.get(k)===v));await check(t.next);
 await page.goBack({waitUntil:'domcontentloaded'});await expect(status).toHaveText(all);await check({});
});
