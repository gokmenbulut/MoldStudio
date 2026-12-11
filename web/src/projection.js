import {bounds} from './geometry.js';

// Conservative raster of the union of ALL projected triangles, including
// edge-on triangles. Clip each triangle against a horizontal grid strip;
// mark every cell in its resulting X range. No watertight input required.
export function projectedRows(p,resolution=1){
 const b=bounds(p);
 if(!Number.isFinite(resolution)||resolution<.25||resolution>5)throw Error('Projection resolution must be 0.25–5 mm.');
 if(b.size[0]<=0||b.size[1]<=0)throw Error('Projection requires nonzero XY size.');
 const step=Math.max(resolution,Math.max(b.size[0],b.size[1])/240);
 const ox=Math.floor(b.lo[0]/step)*step-2*step,oy=Math.floor(b.lo[1]/step)*step-2*step;
 const nx=Math.ceil((b.hi[0]-ox)/step)+3,ny=Math.ceil((b.hi[1]-oy)/step)+3;
 const grid=new Uint8Array(nx*ny),eps=step*1e-8;
 let work=0;
 for(let i=0;i<p.length;i+=9){
   const x=[p[i],p[i+3],p[i+6]],y=[p[i+1],p[i+4],p[i+7]];
   const a=Math.max(0,Math.floor((Math.min(...y)-oy-eps)/step)),z=Math.min(ny-1,Math.floor((Math.max(...y)-oy+eps)/step));
   work+=z-a+1;if(work>12000000)throw Error('Projection work budget exceeded; use a coarser resolution or smaller model.');
   for(let j=a;j<=z;j++){
     const l=oy+j*step-eps,h=oy+(j+1)*step+eps;
     let min=Infinity,max=-Infinity;
     const include=v=>{min=Math.min(min,v);max=Math.max(max,v);};
     for(let k=0;k<3;k++){
       if(y[k]>=l&&y[k]<=h)include(x[k]);
       const n=(k+1)%3,dy=y[n]-y[k];
       if(dy!==0)for(const edge of [l,h]){const t=(edge-y[k])/dy;if(t>=0&&t<=1)include(x[k]+t*(x[n]-x[k]));}
     }
     if(min<=max){
       const l=Math.max(0,Math.floor((min-ox-eps)/step)),h=Math.min(nx-1,Math.floor((max-ox+eps)/step));
       grid.fill(1,j*nx+l,j*nx+h+1);
     }
   }
 }
 // Fill enclosed projected holes: this is an OUTSIDE container, not a
 // reconstruction of an interior cavity or the master.
 const queue=new Int32Array(grid.length);let head=0,tail=0;
 const visit=k=>{if(grid[k]===0){grid[k]=2;queue[tail++]=k;}};
 for(let x=0;x<nx;x++){visit(x);visit((ny-1)*nx+x);}
 for(let y=0;y<ny;y++){visit(y*nx);visit(y*nx+nx-1);}
 while(head<tail){
   const k=queue[head++],x=k%nx,y=Math.floor(k/nx);
   if(x>0)visit(k-1);if(x<nx-1)visit(k+1);if(y>0)visit(k-nx);if(y<ny-1)visit(k+nx);
 }
 const polygons=[];let cells=0,filledHoles=0;
 for(let j=0;j<ny;j++){
   let k=0;
   while(k<nx){
     if(grid[j*nx+k]===2){k++;continue;}
     const a=k;while(k<nx&&grid[j*nx+k]!==2){if(grid[j*nx+k]===0)filledHoles++;cells++;k++;}
     const x0=ox+a*step,x1=ox+k*step,y0=oy+j*step,y1=oy+(j+1)*step;
     polygons.push([[x0,y0],[x1,y0],[x1,y1],[x0,y1]]);
   }
 }
 if(!cells)throw Error('Empty projection.');
 return {polygons,step,cells,filledHoles,area:cells*step*step,gridSize:[nx,ny],triangleRows:work};
}
