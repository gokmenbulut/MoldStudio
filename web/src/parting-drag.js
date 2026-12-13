// Convert a proposed plane coordinate to the same persisted percentage offset
// used by the numeric controls. The input plan is a validated snapshot.
export function planeDragOffset(plan,s,index,coordinate){
 if(!Number.isInteger(index)||index<0||index>=plan.cuts.length||!Number.isFinite(coordinate)||!(plan.span>0))
   throw Error('Invalid parting plane selection or coordinate.');
 const count=plan.cuts.length+1,base=plan.lo+plan.span*((index+1)/count+s.siliconeShift/100);
 // Hundredths of a percentage point are persisted, with the geometry using
 // the rounded value rather than the unrounded pointer position.
 const shift=Math.round((coordinate-base)/plan.span*10000)/100;
 if(shift< -30||shift>30)throw Error('Plane shift must stay within ±30 percentage points.');
 const cut=plan.lo+plan.span*((index+1)/count+(s.siliconeShift+shift)/100);
 const gap=s.dividerThickness+1,previous=plan.cuts[index-1],next=plan.cuts[index+1];
 if(cut<=plan.lo+1||cut+s.dividerThickness>=plan.hi-1||
    (previous!==undefined&&cut-previous<=gap)||(next!==undefined&&next-cut<=gap))
   throw Error('Plane must remain ordered with sufficient divider and edge clearance.');
 return {shift,cut};
}
