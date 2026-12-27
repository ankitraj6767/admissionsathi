import {expect,test} from '@playwright/test';

/** Scoped public searches avoid synthetic all-category analytics and verify
 * the visible results, not an internal router-history implementation detail. */
test('search result group jump then category change then Back restores exact query, scope and result group',async({page},testInfo)=>{
 const query='Indian Institute of Technology';const response=await page.goto('/search?q='+encodeURIComponent(query)+'&type=college',{waitUntil:'domcontentloaded'});expect(response?.status()??200).toBeLessThan(400);
 const scope=page.getByRole('navigation',{name:'Filter search by content type',exact:true}),summary=page.locator('#search-result-summary');await expect(summary).toBeVisible();await expect(scope.getByRole('link',{name:'Colleges',exact:true})).toHaveAttribute('aria-current','page');
 const jumps=page.getByRole('navigation',{name:'Jump to displayed result groups',exact:true});test.skip(await jumps.count()===0,'No public college result group available for this fixture query.');
 const first=jumps.locator('a[href^="#search-results-group-"]').first();const expectedHash=await first.getAttribute('href');expect(expectedHash).toMatch(/^#search-results-group-\d+$/);const original=await summary.innerText();const touch=Boolean(testInfo.project.use.hasTouch);
 if(touch)await first.tap();else{await first.focus();await page.keyboard.press('Enter');}await page.waitForURL(u=>u.pathname==='/search'&&u.searchParams.get('q')===query&&u.searchParams.get('type')==='college'&&u.hash===expectedHash,{waitUntil:'domcontentloaded'});await expect(page.locator(expectedHash!)).toBeVisible();
 const courses=scope.getByRole('link',{name:'Courses',exact:true});if(touch)await courses.tap();else{await courses.focus();await page.keyboard.press('Enter');}await page.waitForURL(u=>u.pathname==='/search'&&u.searchParams.get('q')===query&&u.searchParams.get('type')==='course',{waitUntil:'domcontentloaded'});await expect(courses).toHaveAttribute('aria-current','page');await expect(summary).toBeVisible();
 await page.goBack({waitUntil:'domcontentloaded'});await page.waitForURL(u=>u.pathname==='/search'&&u.searchParams.get('q')===query&&u.searchParams.get('type')==='college'&&u.hash===expectedHash,{waitUntil:'domcontentloaded'});await expect(scope.getByRole('link',{name:'Colleges',exact:true})).toHaveAttribute('aria-current','page');await expect(summary).toHaveText(original);await expect(page.locator(expectedHash!)).toBeVisible();
 await page.goForward({waitUntil:'domcontentloaded'});await page.waitForURL(u=>u.pathname==='/search'&&u.searchParams.get('q')===query&&u.searchParams.get('type')==='course',{waitUntil:'domcontentloaded'});await expect(courses).toHaveAttribute('aria-current','page');
});
