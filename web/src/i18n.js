import {tr} from './i18n-tr.js';
export const languages=['en','tr'];
export const languageKey='moldstudio.language';
export function readLanguage(storage){try{const v=storage?.getItem(languageKey);return languages.includes(v)?v:'en';}catch{return 'en';}}
export function saveLanguage(storage,lang){try{if(languages.includes(lang))storage?.setItem(languageKey,lang);}catch{}}
const localizeImportSuffix=rest=>rest.replace(' Check physical size before generation.',' Oluşturmadan önce fiziksel boyutu kontrol edin.').replace(' Select the STL source unit before generation or repair.',' Oluşturma veya onarımdan önce STL kaynak birimini seçin.');
const dynamic=[
 [/^(Solid overlap detected\.|Sampled surfaces below threshold\.|Bounding boxes certify separation at threshold\.|Clearance threshold unresolved by sampling\.)(.+)$/,(_,a,b)=>({'Solid overlap detected.':'Katı çakışması bulundu.','Sampled surfaces below threshold.':'Örneklenen yüzeyler eşik altında.','Bounding boxes certify separation at threshold.':'Sınır kutuları eşik düzeyinde ayrımı doğruluyor.','Clearance threshold unresolved by sampling.':'Boşluk eşiği örnekleme ile belirlenemedi.'}[a])+b.replace(' Overlap:',' Çakışma:').replace('Bounding-box lower bound:','Sınır kutusu alt sınırı:').replace('Refined lower bound:','İyileştirilmiş alt sınır:').replace('Sampled surface upper bound:','Örneklenen yüzey üst sınırı:').replace('No physical fit certification.','Fiziksel uyum sertifikası değildir.')],
 [/^Sampled material chords: (.+)$/,(_,rest)=>'Örneklenen malzeme aralıkları: '+rest.replace(' · Min ',' · En az ').replace(' · Median ',' · Medyan ').replace(' · Max ',' · En çok ').replace(' · Thin ',' · İnce ').replace(' · Valid rays ',' · Geçerli ışın ').replace(' · Ambiguous ',' · Belirsiz ').replace(' · Empty ',' · Boş ').replace('Not certified minimum thickness.','Doğrulanmış minimum kalınlık değildir.')],
 [/^Section area: (.+) mm² · Perimeter: (.+) mm · Loops: (\d+)$/,(_,a,b,n)=>'Kesit alanı: '+a+' mm² · Çevre: '+b+' mm · Kontur: '+n],
 [/^Distance: ([\s\S]+)$/,(_,rest)=>'Mesafe: '+rest.replaceAll('A: Master (','A: Model (').replaceAll('B: Master (','B: Model (')],
 [/^A: ([\s\S]+)\nSelect the second visible surface point\.$/,(_,rest)=>'A: '+rest.replace(/^Master \(/,'Model (')+'\nİkinci görünür yüzey noktasını seçin.'],
 [/^Target: (.+) · Compensated: (.+) · Scale factor: (.+)$/,(_,a,b,c)=>'Hedef: '+a+' · Telafili: '+b+' · Ölçek çarpanı: '+c],
 [/^Step (\d+) of 4$/,(_,n)=>'Adım '+n+' / 4'],
 [/^Design history: (\d+) \/ (\d+) · up to 50 states\.$/,(_,a,b)=>'Tasarım geçmişi: '+a+' / '+b+' · en çok 50 durum.'],
 [/^Download (.+\.stl)( \(reference only\))?$/,(_,name,ref)=>name+' indir'+(ref?' (yalnızca referans)':'')],
 [/^Download report\.json$/,()=> 'report.json indir'],
 [/^Download assembly ZIP$/,()=> 'Montaj ZIP paketini indir'],
 [/^Download print-bed ZIP$/,()=> 'Baskı ZIP paketini indir'],
 [/^Pour stage (\d+)(.*)$/,(_,n,rest)=>'Döküm aşaması '+n+rest],
 [/^Model loaded\.(.*)$/,(_,rest)=>'Model yüklendi.'+localizeImportSuffix(rest)],
 [/^Model displayed\. Try mesh repair, or use box-only for a container without a silicone estimate\.(.*)$/,(_,rest)=>'Model görüntülendi. Ağ onarımını deneyin veya silikon tahmini olmadan kap oluşturmak için yalnızca kutuyu kullanın.'+localizeImportSuffix(rest)],
 [/^Physical size: (.+) · Source unit: (.+)$/,(_,size,unit)=>'Fiziksel boyut: '+size+' · Kaynak birim: '+unit],
 [/^Unconfirmed preview: (.+) if source is mm\. Choose the actual STL unit\.$/,(_,size)=>'Doğrulanmamış önizleme: '+size+' (kaynak mm ise). Gerçek STL birimini seçin.'],
 [/^(\d+) \/ (\d+) placed$/,(_,a,b)=>a+' / '+b+' yerleştirildi'],
 [/^Project could not be opened: (.+)$/,(_,err)=>'Proje açılamadı: '+err],
 [/^Focused defect region (.+)\. Use Fit to return to the whole model\.$/,(_,n)=>'Kusur bölgesi '+n+' odaklandı. Tüm modele dönmek için Sığdır kullanın.']
];
const fragments=[
 [' Check physical size before generation.',' Oluşturmadan önce fiziksel boyutu kontrol edin.'],
 [' Select the STL source unit before generation or repair.',' Oluşturma veya onarımdan önce STL kaynak birimini seçin.'],
 ['Height-following smooth convex, detailed stepped or rounded level-set envelopes are approximations, not exact surface offsets.','Yüksekliği takip eden pürüzsüz, basamaklı veya yuvarlatılmış zarflar yaklaşık geometrilerdir, tam yüzey ofseti değildir.'],
 ['Open STL: gross capacity only.','Açık STL: yalnızca brüt kapasite.'],
 ['Manual clamps and seals required.','Elle kelepçeleme ve conta gerekir.'],
 ['For upright hollow vessels only. The cavity must pass clearance checks.','Yalnızca dik içi boş kaplar için. Boşluk açıklık kontrollerini geçmelidir.'],
 ['Open STL: observed surfaces only; net silicone volume unavailable.','Açık STL: yalnızca gözlenen yüzeyler; net silikon hacmi hesaplanamaz.'],
 ['Secure the master, fill inside and outside separately to the rim, and validate physical release.','Modeli sabitleyin, iç ve dış bölgeleri ayrı ayrı kenara kadar doldurun ve fiziksel çıkarmayı doğrulayın.'],
 ['Split silicone tooling follows the XY footprint, not a 3D surface offset.','Parçalı silikon aparatı 3D ofseti değil XY izdüşümünü takip eder.'],
 ['Open STL is allowed; gross cavity capacity only.','Açık STL kabul edilir; yalnızca brüt boşluk kapasitesi.'],
 ['Complex shapes may need multipart silicone for release.','Karmaşık şekiller çıkarma için çok parçalı silikon gerektirebilir.'],
 ['Back-facing area:','Ters yüzey alanı:'],['Low-draft area:','Düşük çıkış açısı alanı:'],['Occluded forward samples:','Engellenen örnekler:'],
 ['Only a bounded subset was tested.','Yalnızca sınırlı bir alt küme test edildi.'],['No release certification; model unchanged.','Çıkarma garantisi yok; model değişmedi.']
];
export function translate(source,lang){
 if(typeof source!=='string'||lang!=='tr'||!source.trim())return source;
 const start=source.match(/^\s*/)[0],end=source.match(/\s*$/)[0],key=source.trim();
 if(Object.hasOwn(tr,key))return start+tr[key]+end;
 for(const [re,fn] of dynamic){const m=key.match(re);if(m)return start+fn(...m)+end;}
 let result=key;
 // Only known composite guidance/status messages. Do not translate arbitrary
 // file names, numeric values or worker error strings with generic matching.
 if(/^(Height-following smooth convex|For upright hollow vessels only|Split silicone tooling follows|[+-][XYZ] · Back-facing area:)/.test(key))
   for(const [en,localized] of fragments)result=result.replaceAll(en,localized);
 return start+result+end;
}
// Retain the application's English text as source for reversible UI language
// changes. Translate text nodes/accessible labels only, not form values or IDs.
export function installLocalization({root,selector,storage}){
 let lang=readLanguage(storage);
 const texts=new WeakMap(),attrs=new WeakMap();
 const excluded='script,style,code,pre,canvas,svg,#language,#modelinfo strong,[data-no-translate]';
 const allowed=el=>el&&!el.closest(excluded);
 function textNode(node){
   if(!allowed(node.parentElement))return;
   const old=texts.get(node),current=node.nodeValue;
   const source=old&&current===old.rendered?old.source:current;
   const rendered=translate(source,lang);texts.set(node,{source,rendered});
   if(current!==rendered)node.nodeValue=rendered;
 }
 function attributes(el){
   if(!allowed(el))return;
   let entries=attrs.get(el);if(!entries){entries=new Map();attrs.set(el,entries);}
   for(const name of ['title','aria-label','placeholder']){
     const current=el.getAttribute(name);if(current===null){entries.delete(name);continue;}
     const old=entries.get(name),source=old&&current===old.rendered?old.source:current,rendered=translate(source,lang);
     entries.set(name,{source,rendered});if(current!==rendered)el.setAttribute(name,rendered);
   }
 }
 function visit(node){
   if(node.nodeType===3){textNode(node);return;}
   if(node.nodeType!==1||!allowed(node))return;
   attributes(node);for(const child of node.childNodes)visit(child);
 }
 const observer=new MutationObserver(records=>{
   for(const r of records){
     if(r.type==='characterData')textNode(r.target);
     else if(r.type==='attributes')attributes(r.target);
     else for(const child of r.addedNodes)visit(child);
   }
 });
 function setLanguage(next){
   if(!languages.includes(next))return;
   lang=next;selector.value=lang;root.lang=lang;saveLanguage(storage,lang);visit(root);
 }
 setLanguage(lang);
 selector.addEventListener('change',()=>setLanguage(selector.value));
 observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder']});
 return {get language(){return lang;},setLanguage,disconnect:()=>observer.disconnect()};
}
