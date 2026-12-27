import {expect,test} from '@playwright/test';
test('college hero jump then tab navigation preserves exact prior section and Back/Forward',async({page},info)=>{
 const response=await page.goto('/colleges',{waitUntil:'domcontentloaded'});expect(response?.status()??200).toBeLessThan(400);
 const paths=await page.locator('main article a[href^="/colleges/"]').evaluateAll(links=>[...new Set(links.map(a=>a.getAttribute('href')??'').filter(h=>/^\/colleges\/[a-z0-9][a-z0-9-]*$/.test(h)))]);
 test.skip(!paths.length,'No published college fixture');const base=paths.includes('/colleges/christian-medical-college-vellore')?'/colleges/christian-medical-college-vellore':paths[0];const course=base+'/courses',fees=base+'/fees';
 await page.goto(course,{waitUntil:'domcontentloaded'});
 const jump=page.getByRole('link',{name:'Jump to college sections',exact:true}),rail=page.getByRole('navigation',{name:'College sections'}),fee=rail.getByRole('link',{name:'Fees',exact:true}),courses=rail.getByRole('link',{name:'Courses & Fees',exact:true});
 const activate=async(link:typeof jump)=>{if(info.project.use.hasTouch)await link.tap();else{await link.focus();await page.keyboard.press('Enter');}};
 await expect(jump).toHaveAttribute('href','#college-sections');await expect(courses).toHaveAttribute('aria-current','page');const heading=await page.locator('#college-section-content h2').first().innerText();
 await activate(jump);await page.waitForURL(u=>u.pathname===course&&u.hash==='#college-sections');await activate(fee);await page.waitForURL(u=>u.pathname===fees&&u.hash==='#college-section-content');await expect(fee).toHaveAttribute('aria-current','page');
 await page.goBack({waitUntil:'domcontentloaded'});await page.waitForURL(u=>u.pathname===course&&u.hash==='#college-sections');await expect(courses).toHaveAttribute('aria-current','page');await expect(page.locator('#college-section-content h2').first()).toHaveText(heading);
 await page.goForward({waitUntil:'domcontentloaded'});await page.waitForURL(u=>u.pathname===fees&&u.hash==='#college-section-content');await expect(fee).toHaveAttribute('aria-current','page');
 expect(await page.evaluate(()=>innerWidth===document.documentElement.scrollWidth)).toBeTruthy();
});
