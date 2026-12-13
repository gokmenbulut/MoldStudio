import test from 'node:test';
import assert from 'node:assert/strict';
import {translate,readLanguage,saveLanguage,languageKey} from '../src/i18n.js';
test('exact and dynamic Turkish messages retain technical identifiers',()=>{
 assert.equal(translate('Generate mold','tr'),'Kalıp oluştur');
 assert.equal(translate('  Printed wall  ','tr'),'  Baskı duvarı  ');
 assert.equal(translate('Step 2 of 4','tr'),'Adım 2 / 4');
 assert.equal(translate('Download morph-base.stl','tr'),'morph-base.stl indir');
 assert.equal(translate('Download morph-base.stl (reference only)','tr'),'morph-base.stl indir (yalnızca referans)');
 assert.equal(translate('Physical size: 50 × 40 × 65 mm · Source unit: mm','tr'),'Fiziksel boyut: 50 × 40 × 65 mm · Kaynak birim: mm');
 assert.equal(translate('Model loaded. Check physical size before generation.','tr'),'Model yüklendi. Oluşturmadan önce fiziksel boyutu kontrol edin.');
 assert.match(translate('Height-following smooth convex, detailed stepped or rounded level-set envelopes are approximations, not exact surface offsets. Manual clamps and seals required.','tr'),/Elle kelepçeleme/);
 assert.equal(translate('Unknown kernel diagnostic','tr'),'Unknown kernel diagnostic');
 assert.equal(translate('Generate mold','en'),'Generate mold');
});
test('language preference defaults to English and tolerates blocked storage',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 assert.equal(readLanguage(storage),'en');saveLanguage(storage,'tr');assert.equal(data.get(languageKey),'tr');assert.equal(readLanguage(storage),'tr');
 saveLanguage(storage,'xx');assert.equal(readLanguage(storage),'tr');
 const denied={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};
 assert.equal(readLanguage(denied),'en');assert.doesNotThrow(()=>saveLanguage(denied,'tr'));
});
