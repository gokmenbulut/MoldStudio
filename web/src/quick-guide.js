// Independent, purpose-first guidance. Never silently change units or infer
// a vessel from a mesh's bounding box. Keep the existing advanced mode selector.
export const purposes=[
 {id:'skin',title:'Thin silicone skin',detail:'Poured thin silicone layer around a closed flat-seated master; separate support may be needed.'},
 {id:'ceramic',title:'Ceramic / plaster mold',detail:'Removable casting frame and two plaster reference halves for sequential pouring.'},
 {id:'mother',title:'Existing silicone mold support',detail:'Two rigid height-following halves and removable base around a cured silicone reference.'},
 {id:'morph',title:'Figurine / sculpted object',detail:'Height-following silicone box; smooth or detailed stepped sections.'},
 {id:'vessel',title:'Jar / hollow vessel',detail:'Removable filler to reduce silicone in an upright cavity.'},
 {id:'profile',title:'Wide / irregular object',detail:'Open-top split walls follow the XY silhouette.'},
 {id:'tray',title:'Tray / soap / flat decoration',detail:'One-piece silhouette container with integral floor for a flat-seated master.'},
 {id:'box',title:'Simple silicone container',detail:'Rectangular, round or convex-outline box.'},
 {id:'adapted',title:'Closed, simple master',detail:'Experimental full 3D offset; up to 1,200 triangles.'},
 {id:'split',title:'Direct printed negative',detail:'Rigid two-part negative; not a flexible silicone mold.'}
];
export function guideStage({loaded,unit,generated,busy}){
 if(busy)return {step:0,text:'Working locally. The model stays in your browser.',action:'Working…',target:null};
 if(!loaded)return {step:1,text:'Import your master model, or try a sample.',action:'Import model',target:'file'};
 if(!unit)return {step:2,text:'Confirm the actual model size. STL has no embedded unit.',action:'Choose units',target:'unit'};
 if(!generated)return {step:3,text:'Choose a mold purpose, check the settings and build the parts.',action:'Build mold',target:'generate'};
 return {step:4,text:'Inspect the assembly and its warnings. Download the parts when satisfied.',action:'Review output',target:'report'};
}
