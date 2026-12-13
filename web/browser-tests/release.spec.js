import {test,expect} from '@playwright/test';
import * as THREE from 'three';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
function file(name,size){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size));
 try{return {name,mimeType:'model/stl',buffer:Buffer.from(new STLExporter().parse(mesh,{binary:true}).buffer)};}
 finally{mesh.geometry.dispose();mesh.material.dispose();}
}
test('part editing and exports remain reachable in a short desktop workspace',async({page})=>{
 await page.setViewportSize({width:900,height:650});
 await page.goto('/');
 await page.locator('#file').setInputFiles(file('tall.stl',[50,40,65]));
 await page.locator('#generate').click();
 await page.locator('#partList button').first().click();
 await expect(page.locator('#partControls')).toBeVisible();
 for(const width of [900,1024,1366]){
   await page.setViewportSize({width,height:650});
   const layout=await page.locator('.workspace').evaluate(el=>({
     height:el.clientHeight,content:el.scrollHeight
   }));
   expect(layout.content).toBeLessThanOrEqual(layout.height+1);
   await page.locator('#exports button').last().scrollIntoViewIfNeeded();
   await expect(page.locator('#exports button').last()).toBeInViewport();
 }
});
test('failed generation clears stale downloads and a reset restores the original model',async({page})=>{
 await page.goto('/');
 await page.locator('#language').selectOption('en');
 await page.locator('#file').setInputFiles(file('flat.stl',[60,50,8]));
 await page.locator('#generate').click();
 await expect(page.locator('#exports button')).toHaveCount(1);
 await page.locator('#resize').click();
 await page.locator('#valueZ').fill('1');
 await page.locator('#valueZ').blur();
 await expect(page.locator('#exports button')).toHaveCount(0);
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold could not be created');
 await expect(page.locator('#viewMold')).toBeDisabled();
 await expect(page.locator('#output')).toBeHidden();
 await page.locator('#reset').click();
 await expect(page.locator('#modelinfo')).toContainText('60.0 × 50.0 × 8.0');
 await page.locator('#generate').click();
 await expect(page.locator('#exports button')).toHaveCount(1);
});
test('editing one axis preserves the untouched STL coordinates and blank part edits revert',async({page})=>{
 await page.goto('/');
 await page.locator('#file').setInputFiles(file('offset.stl',[50,40,65]));
 await page.locator('#move').click();
 for(const [id,value] of [['valueY','2.1234'],['valueX','15']]){
   await page.locator('#'+id).fill(value);
   await page.locator('#'+id).blur();
 }
 await page.locator('#generate').click();
 await page.locator('#partList button').first().click();
 await page.locator('#partX').fill('13');
 await page.locator('#partX').blur();
 await page.locator('#partX').fill('');
 await page.locator('#partX').blur();
 expect.soft(await page.locator('#partX').inputValue()).toBe('13');
 const pending=page.waitForEvent('download');
 await page.locator('#exports button').filter({hasText:'morph-base.stl'}).click();
 const chunks=[];
 for await(const chunk of await (await pending).createReadStream())chunks.push(chunk);
 const bytes=Buffer.concat(chunks);
 let min=Infinity,max=-Infinity;
 for(let face=84;face<bytes.length;face+=50)for(const offset of [16,28,40]){
   const y=bytes.readFloatLE(face+offset);
   min=Math.min(min,y);max=Math.max(max,y);
 }
 expect((min+max)/2).toBeCloseTo(2.1234,5);
});

test('drop one STL with separate bodies, edit independently and export only the remaining body',async({page})=>{
 await page.goto('/');
 await page.locator('#language').selectOption('en');
 const group=new THREE.Group();
 for(const x of [-35,35]){
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(40,40,8));
   mesh.position.x=x;group.add(mesh);
 }
 group.updateMatrixWorld(true);
 const bytes=new Uint8Array(new STLExporter().parse(group,{binary:true}).buffer);
 for(const m of group.children){m.geometry.dispose();m.material.dispose();}
 await page.locator('#drop').evaluate((target,raw)=>{
   const dataTransfer=new DataTransfer();
   dataTransfer.items.add(new File([new Uint8Array(raw)],'pair.stl',{type:'model/stl'}));
   target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
 },Array.from(bytes));
 const rows=page.locator('#models .model-row');
 await expect(rows).toHaveCount(2);
 await rows.first().click();
 await page.locator('#resize').click();
 await page.locator('#valueX').fill('125');
 await page.locator('#valueX').blur();
 await expect(page.locator('#modelinfo')).toContainText('50.0 × 40.0 × 8.0');
 await rows.last().click();
 await expect(page.locator('#modelinfo')).toContainText('40.0 × 40.0 × 8.0');
 await page.locator('#generate').click();
 await expect(page.locator('#report .result-row')).toHaveCount(2);
 await page.locator('#models .model-delete').first().click();
 await expect(page.locator('#exports button')).toHaveCount(0);
 await page.locator('#generate').click();
 await expect(page.locator('#exports button')).toHaveCount(1);
 await expect(page.locator('#exports button')).toContainText('model-2-tray-box.stl');
});
test('cancelling restore keeps the repaired mesh available for retry',async({page})=>{
 await page.addInitScript(()=>{
   const send=Worker.prototype.postMessage;
   let held=false;
   Worker.prototype.postMessage=function(message,...args){
     if(message.action==='inspect'&&!held){held=true;return;}
     return send.call(this,message,...args);
   };
 });
 await page.goto('/');
 await page.locator('#language').selectOption('en');
 const f=file('repair.stl',[40,40,8]);
 f.buffer=Buffer.concat([f.buffer,f.buffer.subarray(84,134)]);
 f.buffer.writeUInt32LE(f.buffer.readUInt32LE(80)+1,80);
 await page.locator('#file').setInputFiles(f);
 await page.locator('#repair').click();
 await expect(page.locator('#modelinfo')).toContainText('Closed mesh');
 await page.locator('#restore').click();
 await page.locator('#cancel').click();
 await expect(page.locator('#status')).toHaveText('Operation cancelled.');
 await expect(page.locator('#modelinfo')).toContainText('Closed mesh');
 await page.locator('#restore').click();
 await expect(page.locator('#modelinfo')).toContainText('Mesh errors detected');
});
