import {test,expect} from '@playwright/test';
test('MVC status, health, security and worker WASM',async({page,request})=>{
 test.skip(process.env.MOLDSTUDIO_MVC!=='1','MVC host only');
 const s=await request.get('/api/status');expect(s.ok()).toBeTruthy();expect(await s.json()).toMatchObject({name:'MoldStudio',version:'1.0.0-rc.2',architecture:'ASP.NET Core MVC',geometryProcessing:'browser-local',databaseEnabled:false,accountsEnabled:false});
 expect((await request.get('/health')).ok()).toBeTruthy();const response=await page.goto('/');expect(response.headers()['content-security-policy']).toContain('wasm-unsafe-eval');expect(response.headers()['content-security-policy']).not.toContain("'unsafe-eval'");expect(response.headers()['cache-control']).toContain('no-store');
 await page.locator('#language').selectOption('en');await expect(page.locator('.preview-tag')).toContainText('1.0.0-rc.2');
 await page.locator('#sample').click();await expect(page.locator('#status')).toContainText('Model loaded');
 const wasm=page.waitForResponse(r=>r.url().endsWith('.wasm'));await page.locator('#generate').click();const asset=await wasm;expect(asset.ok()).toBeTruthy();expect(asset.headers()['content-type']).toContain('application/wasm');await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});
});
