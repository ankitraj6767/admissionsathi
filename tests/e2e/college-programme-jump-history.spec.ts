import { expect, test } from '@playwright/test';

/** Pure programme jumps must remain in the router history tree so Back from
 * a different college tab restores the source panel as well as the URL. */
test('programme jump then Fees then Back restores the exact Courses section', async ({page},testInfo)=>{
    const list=await page.goto('/colleges',{waitUntil:'domcontentloaded'});
    expect(list?.status()??200).toBeLessThan(400);
    const paths=await page.locator('main article a[href^="/colleges/"]').evaluateAll(links=>[...new Set(links.map(a=>a.getAttribute('href')??'').filter(href=>/^\/colleges\/[a-z0-9][a-z0-9-]*$/.test(href)))]);
    // Prefer the known verified CMC fixture when present; otherwise inspect a
    // few published profiles without requiring a specific production ID.
    const preferred='/colleges/christian-medical-college-vellore';
    const ordered=[...new Set([...(paths.includes(preferred)?[preferred]:[]),...paths])].slice(0,4);
    let base:string|undefined;
    for(const path of ordered){await page.goto(path+'/courses',{waitUntil:'domcontentloaded'});const anchor=page.getByRole('navigation',{name:'Programme evidence sections'}).getByRole('link',{name:'Programme records',exact:true});if(await anchor.count()){base=path;break;}}
    test.skip(!base,'No active programme records in these published fixture profiles.');
    const courses=base+'/courses',fees=base+'/fees';
    const rail=page.getByRole('navigation',{name:'College sections'});
    const jump=page.getByRole('navigation',{name:'Programme evidence sections'}).getByRole('link',{name:'Programme records',exact:true});
    const fee=rail.getByRole('link',{name:'Fees',exact:true});
    const touch=Boolean(testInfo.project.use.hasTouch);
    await expect(jump).toHaveAttribute('href','#programme-records');
    if(touch)await jump.tap();else{await jump.focus();await page.keyboard.press('Enter');}
    await page.waitForURL(u=>u.pathname===courses&&u.hash==='#programme-records',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#programme-records')).toBeVisible();
    if(touch)await fee.tap();else{await fee.focus();await page.keyboard.press('Enter');}
    await page.waitForURL(u=>u.pathname===fees&&u.hash==='#college-section-content',{waitUntil:'domcontentloaded'});
    await expect(fee).toHaveAttribute('aria-current','page');
    await page.goBack({waitUntil:'domcontentloaded'});
    await page.waitForURL(u=>u.pathname===courses&&u.hash==='#programme-records',{waitUntil:'domcontentloaded'});
    await expect(rail.getByRole('link',{name:'Courses & Fees',exact:true})).toHaveAttribute('aria-current','page');
    await expect(page.locator('#programme-records')).toBeVisible();
    await page.goForward({waitUntil:'domcontentloaded'});
    await page.waitForURL(u=>u.pathname===fees&&u.hash==='#college-section-content',{waitUntil:'domcontentloaded'});
    await expect(fee).toHaveAttribute('aria-current','page');
});
