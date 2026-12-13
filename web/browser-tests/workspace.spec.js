import {test,expect} from '@playwright/test';
import * as THREE from 'three';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
function stl(size){const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size));try{return Buffer.from(new STLExporter().parse(mesh,{binary:true}).buffer);}finally{mesh.geometry.dispose();mesh.material.dispose();}}
const file=(name,size)=>({name,mimeType:'model/stl',buffer:stl(size)});
async function open(page){await page.goto('/');await page.locator('#language').selectOption('en');}
test('only STL import, editing and automatic generation in the default interface',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await open(page);
 await expect(page.locator('#generate')).toBeDisabled();await expect(page.locator('#mode')).toHaveCount(0);await expect(page.locator('#advancedSettings')).toHaveCount(0);
 await expect(page.locator('#sample')).toHaveCount(0);await page.locator('#file').setInputFiles(file('tall.stl',[50,40,65]));await expect(page.locator('#status')).toContainText('Model loaded');await expect(page.locator('#modelinfo')).toContainText('50.0 × 40.0 × 65.0 mm');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});await expect(page.locator('#report')).toContainText('Shape-following silicone tooling');
 const button=page.locator('#exports button').filter({hasText:'morph-shell-left.stl'});await expect(button).toBeVisible();
 const pending=page.waitForEvent('download');await button.click();const d=await pending;
 expect(d.suggestedFilename()).toBe('model-1-morph-shell-left.stl');const stream=await d.createReadStream(),chunks=[];for await(const c of stream)chunks.push(c);
 const bytes=Buffer.concat(chunks);expect(bytes.length).toBeGreaterThan(84);const g=new STLLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));expect(g.attributes.position.count).toBeGreaterThan(0);g.dispose();
 expect(errors).toEqual([]);await page.screenshot({path:'test-results/moldstudio-rewrite.png'});
});
test('multiple imported STLs independently move rotate resize and regenerate',async({page})=>{
 await open(page);await page.locator('#file').setInputFiles([file('flat.stl',[60,50,8]),file('second.stl',[20,20,30])]);
 await expect(page.locator('#models .model-row')).toHaveCount(2);
 await expect(page.locator('#models .model-row').first()).toBeEnabled();
 const list=await page.locator('#models').boundingBox(),first=await page.locator('#models .model-row').first().boundingBox();expect(list.height).toBeGreaterThanOrEqual(first.height);
 await page.locator('#models .model-row').first().click();
 await page.locator('#move').click();await page.locator('#valueX').fill('25');await page.locator('#valueX').blur();await expect(page.locator('#valueX')).toHaveValue('25');
 await page.locator('#resize').click();await page.locator('#valueX').fill('150');await page.locator('#valueX').blur();await expect(page.locator('#modelinfo')).toContainText('90.0 × 50.0 × 8.0');
 await page.locator('#rotate').click();await page.locator('#valueY').fill('90');await page.locator('#valueY').blur();await expect(page.locator('#modelinfo')).toContainText('8.0 × 50.0 × 90.0');
 await page.locator('#models .model-row').nth(1).click();await expect(page.locator('#modelinfo')).toContainText('20.0 × 20.0 × 30.0');
 await page.locator('#models .model-row').first().click();await page.locator('#reset').click();await expect(page.locator('#modelinfo')).toContainText('60.0 × 50.0 × 8.0');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});await expect(page.locator('#report')).toContainText('Flat tray mold');await expect(page.locator('#report')).toContainText('Shape-following silicone tooling');await expect(page.getByRole('button',{name:'Download all STL tools'})).toBeVisible();
 await page.locator('#viewModel').click();await page.locator('#move').click();await page.locator('#valueX').fill('10');await page.locator('#valueX').blur();await expect(page.locator('#output')).toBeHidden();
});
test('invalid mesh can be repaired and original restored',async({page})=>{
 await open(page);const raw=stl([40,40,40]);const dup=Buffer.concat([raw,raw.subarray(84,134)]);dup.writeUInt32LE(raw.readUInt32LE(80)+1,80);
 await page.locator('#file').setInputFiles({name:'duplicate.stl',mimeType:'model/stl',buffer:dup});await expect(page.locator('#modelinfo')).toContainText('Mesh errors detected');await expect(page.locator('#repair')).toBeVisible();
 await page.locator('#repair').click();await expect(page.locator('#modelinfo')).toContainText('Closed mesh',{timeout:60000});await expect(page.locator('#restore')).toBeVisible();
 await page.locator('#restore').click();await expect(page.locator('#modelinfo')).toContainText('Mesh errors detected');await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});await expect(page.locator('#report')).toContainText('Surface-only tooling');
});

test('user may explicitly create surface-only tooling without modifying a damaged STL',async({page})=>{
 await open(page);const raw=stl([40,40,65]),cut=raw.subarray(0,raw.length-50);cut.writeUInt32LE(raw.readUInt32LE(80)-1,80);
 await page.locator('#file').setInputFiles({name:'open.stl',mimeType:'model/stl',buffer:cut});await expect(page.locator('#modelinfo')).toContainText('Mesh errors detected');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});await expect(page.locator('#report')).toContainText('Surface-only tooling');await expect(page.locator('#report')).not.toContainText('Estimated silicone');await expect(page.locator('#modelinfo')).toContainText('Mesh errors detected');
});

test('delete either model with row control or Delete key and switch solid/X-ray',async({page})=>{
 await open(page);await page.locator('#file').setInputFiles([file('first.stl',[40,30,20]),file('second.stl',[20,20,20])]);
 await expect(page.locator('#models .model-row')).toHaveCount(2);await expect(page.locator('#models .model-row').first()).toBeEnabled();
 await page.locator('#xrayView').click();await expect(page.locator('#xrayView')).toHaveAttribute('aria-pressed','true');
 await page.locator('#solidView').click();await expect(page.locator('#solidView')).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Remove first.stl',exact:true}).click();await expect(page.locator('#models .model-row')).toHaveCount(1);
 await page.locator('#models .model-row').first().click();await page.keyboard.press('Delete');
 await expect(page.locator('#models .model-row')).toHaveCount(0);await expect(page.locator('#empty')).toBeVisible();await expect(page.locator('#generate')).toBeDisabled();
});

async function downloadArchive(page){
 const archive=page.waitForEvent('download');
 await page.locator('#exports .download-all').click();
 const zip=await archive,chunks=[];
 expect(zip.suggestedFilename()).toBe('mold-tools.zip');
 for await(const chunk of await zip.createReadStream())chunks.push(chunk);
 const bytes=Buffer.concat(chunks),entries=new Map();
 let pos=0;
 while(bytes.readUInt32LE(pos)===0x04034b50){
   const size=bytes.readUInt32LE(pos+18),nameEnd=pos+30+bytes.readUInt16LE(pos+26);
   const name=bytes.toString('utf8',pos+30,nameEnd),start=nameEnd+bytes.readUInt16LE(pos+28);
   entries.set(name,bytes.subarray(start,start+size));
   pos=start+size;
 }
 return entries;
}

test('mold parts move independently and reassemble without changing STL exports',async({page})=>{
 await open(page);await page.locator('#file').setInputFiles(file('tall.stl',[50,40,65]));
 await expect(page.locator('#status')).toContainText('Model loaded');await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:110000});
 await expect(page.locator('#partPanel')).toBeVisible();const download=async()=>{const p=page.waitForEvent('download');await page.locator('#exports button').filter({hasText:'morph-shell-left.stl'}).click();const d=await p,stream=await d.createReadStream(),chunks=[];for await(const c of stream)chunks.push(c);return Buffer.concat(chunks);};const original=await download();await page.locator('#partList button').first().click();await page.keyboard.press('Delete');
 await expect(page.locator('#models .model-row')).toHaveCount(1);
 await expect(page.locator('#partPanel')).toBeVisible();
 await page.locator('#partX').fill('25');await page.locator('#partX').blur();await expect(page.locator('#partX')).toHaveValue('25');expect((await download()).equals(original)).toBeTruthy();
 const entries=await downloadArchive(page);
 expect(entries.size).toBe(3);
 expect(entries.get('model-1-morph-shell-left.stl').equals(original)).toBe(true);
 await page.locator('#assembleParts').click();await expect(page.locator('#partX')).toHaveValue('0');await page.locator('#explodeParts').click();await expect(page.locator('#output')).toBeVisible();
});

test('round taper imported from STL uses open-top tooling in both languages',async({page})=>{
 await open(page);
 const mesh=new THREE.Mesh(new THREE.CylinderGeometry(15,25,60,64));
 mesh.geometry.rotateX(Math.PI/2);
 // Match the seam vertices at 0 and 2π exactly in this closed fixture.
 const coords=mesh.geometry.attributes.position.array;
 for(let i=0;i<coords.length;i++)if(Math.abs(coords[i])<1e-10)coords[i]=0;
 const buffer=Buffer.from(new STLExporter().parse(mesh,{binary:true}).buffer);
 mesh.geometry.dispose();mesh.material.dispose();
 await page.locator('#file').setInputFiles({name:'taper.stl',mimeType:'model/stl',buffer});
 await expect(page.locator('#status')).toContainText('Model loaded');
 await expect(page.locator('#modelinfo')).toContainText('Closed mesh');
 // A 45-degree turn is eight whole segments of this 64-sided circle.
 // Rotating the bounding box instead would incorrectly show 70.7 mm.
 await page.locator('#rotate').click();
 await page.locator('#valueZ').fill('45');
 await page.locator('#valueZ').blur();
 await expect(page.locator('#modelinfo')).toContainText('50.0 × 50.0 × 60.0 mm',{timeout:3000});
 await page.locator('#generate').click();
 await expect(page.locator('#report')).toContainText('tapered circular wall, open top');
 await expect(page.locator('#partList button')).toHaveCount(3);
 await page.locator('#language').selectOption('tr');
 await expect(page.locator('#report')).toContainText('eğimli dairesel duvar, açık üst');
 await page.locator('#file').setInputFiles(file('next.stl',[20,20,20]));
 await expect(page.locator('#models .model-row')).toHaveCount(2);
 await page.locator('#move').click();
 // Right edge at 25 mm + 15 mm spacing + half of the new model.
 await expect(page.locator('#valueX')).toHaveValue('50');
});

test('language changes cannot expose a partial batch before cancellation or retry',async({page})=>{
 // Hold the second request so the first result is ready regardless of CPU speed.
 await page.addInitScript(()=>{
   const send=Worker.prototype.postMessage;
   let requests=0;
   Worker.prototype.postMessage=function(message,...args){
     if(message.action==='generate'&&++requests===2){
       window.secondModelPending=true;
       return;
     }
     return send.call(this,message,...args);
   };
 });
 await open(page);
 await page.locator('#file').setInputFiles([file('first.stl',[50,40,65]),file('second.stl',[60,50,8])]);
 await expect(page.locator('#models .model-row')).toHaveCount(2);
 await page.locator('#generate').click();
 await page.waitForFunction(()=>window.secondModelPending);
 await page.locator('#language').selectOption('tr');
 expect(await page.locator('#exports button').count()).toBe(0);
 await expect(page.locator('#output')).toBeHidden();
 await page.locator('#cancel').click();
 await expect(page.locator('#generate')).toBeEnabled();
 await page.locator('#language').selectOption('en');
 await expect(page.locator('#output')).toBeHidden();
 await expect(page.locator('#exports button')).toHaveCount(0);
 await page.locator('#generate').click();
 await expect(page.locator('#status')).toContainText('Mold generated');
 await expect(page.locator('#report .result-row')).toHaveCount(2);
 await expect(page.locator('#exports button').filter({hasText:'model-1-'})).toHaveCount(3);
 await expect(page.locator('#exports button').filter({hasText:'model-2-'})).toHaveCount(1);
 const entries=await downloadArchive(page);
 expect([...entries.keys()].sort()).toEqual([
   'model-1-morph-base.stl','model-1-morph-shell-left.stl',
   'model-1-morph-shell-right.stl','model-2-tray-box.stl'
 ]);
});
