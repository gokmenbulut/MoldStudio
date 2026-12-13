import {svgPath} from './svg-path.js';
// XML is parsed only as detached data and never inserted into the page.
export function readSvg(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>1000000)throw Error('SVG exceeds 1 MB.');
 let source=new TextDecoder('utf-8',{fatal:true}).decode(buffer).replace(/^\uFEFF?\s*<\?xml[^?]*\?>/i,'');
 source=source.replace(/^\s*<\?xml[^?]*\?>/i,'');
 if(/<!|<\?|&/.test(source))throw Error('SVG declarations, entities and comments are not supported. Export plain SVG.');
 const doc=new DOMParser().parseFromString(source,'image/svg+xml'),root=doc.documentElement;
 if(root.localName!=='svg'||root.namespaceURI!=='http://www.w3.org/2000/svg'||doc.querySelector('parsererror'))throw Error('Invalid SVG document.');
 const shapes=[];let points=0,nodes=0;
 const num=(e,k,def)=>{const a=e.getAttribute(k);if(a===null&&def!==undefined)return def;if(a===null||!/^\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?\s*$/.test(a))throw Error('Invalid SVG '+k);const n=Number(a);if(!Number.isFinite(n)||Math.abs(n)>1e8)throw Error('Invalid SVG coordinate.');return n;};
 const attrs={svg:['xmlns','version','width','height','viewBox','preserveAspectRatio'],g:[],path:['d'],polygon:['points'],rect:['x','y','width','height'],circle:['cx','cy','r'],ellipse:['cx','cy','rx','ry']};
 function walk(e,rule='NonZero',fill='black',depth=0){
   if(++nodes>512||depth>20||!Object.hasOwn(attrs,e.localName)||e.namespaceURI!==root.namespaceURI)throw Error('Unsupported or oversized SVG element. Use plain filled paths, polygons, rectangles or circles.');
   for(const a of e.attributes)if(![...attrs[e.localName],'fill','fill-rule','stroke','id'].includes(a.name))throw Error('Unsupported SVG attribute '+a.name+'. Flatten transforms and styles first.');
   const r=e.getAttribute('fill-rule');if(r!==null){if(!['evenodd','nonzero'].includes(r))throw Error('Unsupported SVG fill rule.');rule=r==='evenodd'?'EvenOdd':'NonZero';}
   const f=e.getAttribute('fill');if(f!==null){if(!/^(?:#[0-9a-f]{3,8}|[a-z]+)$/i.test(f))throw Error('Unsupported SVG fill.');fill=f;}
   const stroke=e.getAttribute('stroke');if(stroke!==null&&stroke!=='none')throw Error('Convert SVG strokes to filled outlines.');
   if(['svg','g'].includes(e.localName)){if(e!==root&&e.localName==='svg')throw Error('Nested SVG not supported.');for(const child of e.children)walk(child,rule,fill,depth+1);return;}
   if(e.children.length)throw Error('Unexpected SVG child element.');
   if(fill==='none')return;
   let contours;
   if(e.localName==='path')contours=svgPath(e.getAttribute('d')||'');
   else if(e.localName==='polygon'){const p=e.getAttribute('points')||'';contours=svgPath('M '+p+' Z');}
   else if(e.localName==='rect'){const x=num(e,'x',0),y=num(e,'y',0),w=num(e,'width'),h=num(e,'height');if(w<=0||h<=0)throw Error('Invalid SVG rectangle.');contours=[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]];}
   else{const x=num(e,'cx',0),y=num(e,'cy',0),rx=num(e,e.localName==='circle'?'r':'rx'),ry=e.localName==='circle'?rx:num(e,'ry');if(rx<=0||ry<=0)throw Error('Invalid SVG ellipse.');contours=[Array.from({length:96},(_,i)=>[x+rx*Math.cos(i*Math.PI/48),y+ry*Math.sin(i*Math.PI/48)])];}
   for(const p of contours){points+=p.length;if(points>20000||p.some(q=>q.some(v=>!Number.isFinite(v)||Math.abs(v)>1e8)))throw Error('SVG point budget exceeded.');}
   shapes.push({contours,rule});
 }
 walk(root);if(!shapes.length)throw Error('SVG contains no filled contours.');return shapes;
}
