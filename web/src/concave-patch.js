// Ear clipping for small, simple, near-planar boundary polygons. Returns
// triangles in the reversed original boundary orientation (closing the hole).
// Refuse self-crossing, touching nonadjacent edges, and ambiguous collinearity.
export function concavePatch(p,n,eps){
 const drop=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),axes=[0,1,2].filter(k=>k!==drop);
 const q=p.map(v=>axes.map(k=>v[k])),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const lenEps=Math.sqrt(eps)*.1;
 const on=(a,b,c)=>Math.abs(cross(a,b,c))<=eps&&c.every((v,k)=>v>=Math.min(a[k],b[k])-lenEps&&v<=Math.max(a[k],b[k])+lenEps);
 const intersects=(a,b,c,d)=>{
   const x=cross(a,b,c),y=cross(a,b,d),u=cross(c,d,a),v=cross(c,d,b);
   return (x>eps&&y< -eps||x< -eps&&y>eps)&&(u>eps&&v< -eps||u< -eps&&v>eps)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
 };
 for(let i=0;i<q.length;i++)for(let j=i+1;j<q.length;j++){
   if(j===i+1||i===0&&j===q.length-1)continue;
   if(intersects(q[i],q[(i+1)%q.length],q[j],q[(j+1)%q.length]))return null;
 }
 const signed=q.reduce((sum,a,i)=>sum+a[0]*q[(i+1)%q.length][1]-a[1]*q[(i+1)%q.length][0],0);
 if(Math.abs(signed)<=eps)return null;
 const direction=Math.sign(signed),ids=q.map((_,i)=>i),out=[];
 const inside=(a,b,c,v)=>direction*cross(a,b,v)>=-eps&&direction*cross(b,c,v)>=-eps&&direction*cross(c,a,v)>=-eps;
 while(ids.length>3){
   let found=false;
   for(let j=0;j<ids.length;j++){
     const a=ids[(j+ids.length-1)%ids.length],b=ids[j],c=ids[(j+1)%ids.length];
     if(direction*cross(q[a],q[b],q[c])<=eps)continue;
     if(ids.some(i=>i!==a&&i!==b&&i!==c&&inside(q[a],q[b],q[c],q[i])))continue;
     out.push(...p[c],...p[b],...p[a]);ids.splice(j,1);found=true;break;
   }
   if(!found)return null;
 }
 if(direction*cross(q[ids[0]],q[ids[1]],q[ids[2]])<=eps)return null;
 out.push(...p[ids[2]],...p[ids[1]],...p[ids[0]]);
 return out;
}
