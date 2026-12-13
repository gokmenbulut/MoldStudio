import {bounds,settings,transform,inspect,toSolid,expandMesh} from './geometry.js';

// Assembled geometry for sequential plaster casting. References are intended
// plaster solids, never print tools. A removable external stock box surrounds
// both halves; a separately prepared parting bed is needed for each pour.
export function ceramicMold(w,raw,input){
 const s=settings(input);
 if(s.mode!=='ceramic'||s.clearance<5||s.wall<2||s.floor<2||s.top<2||s.siliconeShrinkPct!==0)throw Error('Ceramic tooling requires side stock >= 5 mm, wall/base/top >= 2 mm and zero silicone shrinkage.');
 const master=transform(raw,{...s,mode:'open'}),q=inspect(master),b=bounds(master);
 if(!q.closed||q.triangles>100000)throw Error('Ceramic tooling requires a closed master with at most 100,000 triangles.');
 const owned=[],own=x=>(owned.push(x),x),M=w.Manifold,tol=.002;
 const hit=(a,b)=>own(a.intersect(b)).volume(),one=(a,label)=>{if(a.isEmpty()||a.decompose().map(own).length!==1)throw Error(label+' must be one connected solid.');return a;};
 const block=(lo,hi)=>own(own(M.cube(hi.map((v,k)=>v-lo[k]))).translate(lo));
 const cyl=(x,y,z0,z1,r)=>own(own(M.cylinder(z1-z0,r,r,64)).translate([x,y,z0]));
 try{
   const m=one(own(toSolid(w,master)),'Ceramic master');
   const a=b.size[0]/2+s.clearance,c=b.size[1]/2+s.clearance,h=b.hi[2]+s.top,z0=-s.clearance;
   const stock=block([-a,-c,z0],[a,c,h]),outside=block([-a-s.wall,-c-s.wall,z0],[a+s.wall,c+s.wall,h]);
   const r=s.ceramicInlet,y=s.ceramicInletY;
   if(r+2>=a||Math.abs(y)+r+2>=c)throw Error('Ceramic inlet needs at least 2 mm of surrounding stock.');
   const probe=cyl(0,y,0,h+1,r),contact=own(m.intersect(probe));
   if(contact.isEmpty()||contact.volume()<.01)throw Error('Ceramic inlet misses master. Adjust inlet Y or orientation.');
   const inlet=cyl(0,y,Math.max(0,contact.boundingBox().max[2]-.5),h+1,r);
   const cavity=one(own(m.add(inlet)),'Master and inlet');
   const plaster=own(stock.subtract(cavity)),[right,left]=plaster.splitByPlane([1,0,0],0).map(own);
   one(left,'Left plaster half');one(right,'Right plaster half');
   const wall=own(outside.subtract(stock)),[frameRight,frameLeft]=wall.splitByPlane([1,0,0],0).map(own);
   const base=block([-a-s.wall,-c-s.wall,z0-s.floor],[a+s.wall,c+s.wall,z0]);
   const solids=[frameLeft,frameRight,base,left,right],names=['ceramic-frame-left','ceramic-frame-right','ceramic-base','plaster-half-left','plaster-half-right'],verified=[];
   const parts=solids.map((solid,i)=>{
     one(solid,names[i]);
     const positions=expandMesh(solid.getMesh());
     if(!inspect(positions).closed)throw Error(names[i]+' failed closed STL check.');
     const exact=one(own(toSolid(w,positions)),names[i]);
     if(Math.abs(exact.volume()-solid.volume())>Math.max(tol,solid.volume()*1e-6)||hit(exact,m)>tol||hit(exact,inlet)>tol)throw Error(names[i]+' failed serialized fit checks.');
     verified.push(exact);
     return {name:names[i],positions,role:i<3?'tool':'reference',purpose:i<3?'plaster-casting-frame':'plaster-reference',volumeMl:exact.volume()/1000};
   });
   for(let i=0;i<verified.length;i++)for(let j=i+1;j<verified.length;j++)if(hit(verified[i],verified[j])>tol)throw Error('Ceramic assembly parts overlap.');
   const plasterMl=parts[3].volumeMl+parts[4].volumeMl,expected=(stock.volume()-own(cavity.intersect(stock)).volume())/1000;
   if(Math.abs(plasterMl-expected)>Math.max(.000002,expected*1e-6))throw Error('Plaster volume conservation failed.');
   return {master,parts,report:{type:'Two-part plaster mold planning (experimental)',model:q,dimensions:[2*(a+s.wall),2*(c+s.wall),h-z0+s.floor],materialMl:parts.slice(0,3).reduce((n,p)=>n+p.volumeMl,0),siliconeMl:null,siliconeGrams:null,castingMl:m.volume()/1000,ceramic:{plasterMl,plasterGrams:plasterMl*s.ceramicDensity,densityGPerMl:s.ceramicDensity,halfMl:parts.slice(3).map(p=>p.volumeMl),inletDiameterMm:2*r,inletCenterMm:[0,y],partingAxis:'X',sideStockMm:s.clearance,castShrinkPct:s.castShrinkPct,physicalVerified:false},warning:'Experimental two-part plaster mold planning, not a finished production process. Print only the removable frame and base. Plaster-half STLs are geometric references; use suitable porous casting plaster and a separately prepared parting bed, seals, release agent and master supports to cast each half sequentially. No registration keys, rigid extraction, slip drainage, absorption, drying or firing verification. Mixed plaster density is a user estimate, not a mixing recipe. Validate actual material shrinkage and release physically.'}};
 }finally{for(const a of owned.reverse())a.delete();}
}
