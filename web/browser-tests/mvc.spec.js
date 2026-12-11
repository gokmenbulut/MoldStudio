import {test,expect} from '@playwright/test';
test('MVC status, health, security headers and WASM delivery',async({page,request})=>{
  test.skip(process.env.MOLDSTUDIO_MVC!=='1','MVC host only');
  const status=await request.get('/api/status');expect(status.ok()).toBeTruthy();
  expect(await status.json()).toMatchObject({name:'MoldStudio',version:'0.17.0-dev',architecture:'ASP.NET Core MVC',geometryProcessing:'browser-local',databaseEnabled:false,accountsEnabled:false});
  expect((await request.get('/health')).ok()).toBeTruthy();
  const response=await page.goto('/');expect(response.headers()['content-security-policy']).toContain('wasm-unsafe-eval');
  expect(response.headers()['content-security-policy']).not.toContain("'unsafe-eval'");
  expect(response.headers()['cache-control']).toContain('no-store');
  await expect(page.locator('.preview-tag')).toContainText('0.17.0-dev');
  const wasm=page.waitForResponse(r=>r.url().endsWith('.wasm'));
  const worker=page.waitForResponse(r=>/\/geometry\.worker-[^/]+\.js$/.test(r.url()));
  await page.locator('#sample').click();
  await expect(page.locator('#status')).toContainText('Model loaded');
  await page.locator('#generate').click();
  const workerResponse=await worker;expect(workerResponse.headers()['content-security-policy']).toContain("'unsafe-eval'");
  const asset=await wasm;expect(asset.ok()).toBeTruthy();expect(asset.headers()['content-type']).toContain('application/wasm');
  await expect(page.locator('#status')).toContainText('Mold generated',{timeout:30000});
});
