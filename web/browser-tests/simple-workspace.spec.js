import {test,expect} from '@playwright/test';
test('Turkish and mobile layout supports the complete basic workflow',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.locator('#language').selectOption('tr');await expect(page.locator('#generate')).toHaveText('Kalıp oluştur');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model yüklendi');await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Kalıp oluşturuldu',{timeout:90000});await expect(page.locator('#report')).toContainText('Şekle uyumlu silikon kalıp aparatı');await expect(page.locator('#exports button').first()).toBeVisible();
 await page.screenshot({path:'test-results/moldstudio-mobile.png',fullPage:true});
});
