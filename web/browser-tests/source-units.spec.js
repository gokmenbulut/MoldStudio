import {test,expect} from '@playwright/test';
import * as THREE from 'three';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
test('source units are applied on import',async({page})=>{
 await page.goto('/');await page.locator('#language').selectOption('en');await page.locator('#unit').selectOption('cm');
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(7.5,7.5,7));const bytes=Buffer.from(new STLExporter().parse(mesh,{binary:true}).buffer);mesh.geometry.dispose();mesh.material.dispose();
 await page.locator('#file').setInputFiles({name:'fixture.stl',mimeType:'model/stl',buffer:bytes});await expect(page.locator('#modelinfo')).toContainText('75.0 × 75.0 × 70.0 mm');
 await page.locator('#generate').click();await expect(page.locator('#status')).toContainText('Mold generated',{timeout:90000});
});
