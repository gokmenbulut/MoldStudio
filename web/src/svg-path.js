// Restricted path grammar. No browser rendering, scripts, external references,
// transforms or implicit open-path fill. Curves are polygonal approximations.
const token=/[A-Za-z]|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/g;
export function svgPath(d){
 if(typeof d!=='string'||d.length>200000)throw Error('SVG path exceeds limit.');
 const t=[];let end=0;
 for(const m of d.matchAll(token)){if(!/^[\s,]*$/.test(d.slice(end,m.index)))throw Error('Invalid SVG path syntax.');t.push(m[0]);end=m.index+m[0].length;}
 if(!/^[\s,]*$/.test(d.slice(end))||t.length>40000)throw Error('Invalid or oversized SVG path.');
 let i=0,cmd='',x=0,y=0,start=null,poly=null,points=0,previous='',control=null;
 const out=[],isCmd=s=>/^[A-Za-z]$/.test(s||''),num=()=>{if(i>=t.length||isCmd(t[i]))throw Error('Missing SVG path coordinate.');const n=Number(t[i++]);if(!Number.isFinite(n)||Math.abs(n)>1e8)throw Error('Invalid SVG coordinate.');return n;};
 const add=(a,b)=>{if(!Number.isFinite(a)||!Number.isFinite(b)||Math.max(Math.abs(a),Math.abs(b))>1e8||++points>20000)throw Error('SVG path point budget exceeded.');if(!poly.length||poly.at(-1)[0]!==a||poly.at(-1)[1]!==b)poly.push([a,b]);};
 while(i<t.length){
   if(isCmd(t[i]))cmd=t[i++];
   else if(!cmd)throw Error('SVG path requires a command.');
   const c=cmd.toUpperCase(),rel=cmd!==c;
   if(c==='Z'){
     if(!poly||poly.length<3)throw Error('SVG path contour must contain at least three points.');
     if(poly[0][0]===poly.at(-1)[0]&&poly[0][1]===poly.at(-1)[1])poly.pop();
     if(poly.length<3)throw Error('Degenerate SVG contour.');
     out.push(poly);[x,y]=start;poly=null;cmd='';control=null;previous='Z';continue;
   }
   if(!'MLHV CQST'.replaceAll(' ','').includes(c))throw Error('Unsupported SVG path command '+c+'. Convert arcs to cubic curves.');
   const pair=()=>[num()+(rel?x:0),num()+(rel?y:0)];
   if(c==='M'){if(poly)throw Error('Close SVG contours with Z.');[x,y]=pair();poly=[];start=[x,y];add(x,y);cmd=rel?'l':'L';control=null;}
   else{
     if(!poly)throw Error('SVG contour must start with M.');
     let next;
     if(c==='L')next=pair();
     else if(c==='H')next=[num()+(rel?x:0),y];
     else if(c==='V')next=[x,num()+(rel?y:0)];
     else{
       let a,b;
       if(c==='C'){a=pair();b=pair();next=pair();}
       if(c==='S'){a=['C','S'].includes(previous)&&control?[2*x-control[0],2*y-control[1]]:[x,y];b=pair();next=pair();}
       if(c==='Q'){a=pair();next=pair();}
       if(c==='T'){a=['Q','T'].includes(previous)&&control?[2*x-control[0],2*y-control[1]]:[x,y];next=pair();}
       for(let j=1;j<=24;j++){const v=j/24,u=1-v;
         if(b)add(u*u*u*x+3*u*u*v*a[0]+3*u*v*v*b[0]+v*v*v*next[0],u*u*u*y+3*u*u*v*a[1]+3*u*v*v*b[1]+v*v*v*next[1]);
         else add(u*u*x+2*u*v*a[0]+v*v*next[0],u*u*y+2*u*v*a[1]+v*v*next[1]);
       }
       control=b||a;
     }
     if(['L','H','V'].includes(c)){add(...next);control=null;}
     [x,y]=next;
   }
   previous=c;
 }
 if(poly||!out.length)throw Error('SVG requires explicitly closed filled paths.');
 return out;
}
