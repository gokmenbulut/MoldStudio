// Mode suitability based on topology and triangle budget. A vessel
// candidate still requires an observed-cavity check; no automatic mode switch.
export function workflowGuidance(quality,mode){
 if(!quality)return {level:'neutral',text:'Import a model to check workflow suitability.',alternatives:[]};
 const open=!quality.closed,dense=quality.triangles>1200;
 if(open&&['adapted','open','split','core'].includes(mode))return {level:'blocked',text:'This workflow requires a closed STL. Repair has not been validated. Use silhouette tooling for a general shape, or vessel filler tooling for an upright hollow vessel. These are silicone-making tools, not direct negatives.',alternatives:['profile','vessel']};
 if(mode==='adapted'&&dense)return {level:'blocked',text:'Full 3D offset currently accepts at most 1,200 triangles. Silhouette tooling accepts dense meshes, but follows XY only.',alternatives:['profile','vessel']};
 if(mode==='tray')return open?{level:'blocked',text:'Tray requires a closed master with a flat seating face.',alternatives:['profile']}:{level:'caution',text:'Tray requires a flat seating face at Z=0. Secure and seal the master to prevent silicone underflow; release is not guaranteed.',alternatives:['profile']};
 if(mode==='ceramic')return open||quality.triangles>100000?{level:'blocked',text:'Ceramic tooling requires a closed master with at most 100,000 triangles.',alternatives:[]}:{level:'caution',text:'Print the frame and base only. Cast porous plaster halves with a separately prepared parting bed; verify rigid release and drainage.',alternatives:[]};
 if(mode==='mother')return open||quality.triangles>100000?{level:'blocked',text:'Mother mold requires a closed silicone reference with at most 100,000 triangles.',alternatives:[]}:{level:'caution',text:'Use the existing cured silicone geometry, not the product. Confirm dimensions and verify physical support and removal.',alternatives:[]};
 if(mode==='morph')return {level:'caution',text:'Height-following smooth convex, detailed stepped or rounded level-set envelopes are approximations, not exact surface offsets. '+(open?'Open STL: gross capacity only. ':'')+'Manual clamps and seals required.',alternatives:['profile']};
 if(mode==='vessel')return {level:'caution',text:'For upright hollow vessels only. The cavity must pass clearance checks. '+(open?'Open STL: observed surfaces only; net silicone volume unavailable. ':'')+'Secure the master, fill inside and outside separately to the rim, and validate physical release.',alternatives:['profile']};
 if(mode==='profile')return {level:'caution',text:'Split silicone tooling follows the XY footprint, not a 3D surface offset. '+(open?'Open STL is allowed; gross cavity capacity only. ':'')+'Complex shapes may need multipart silicone for release.',alternatives:[]};
 if(mode==='box'&&open)return {level:'caution',text:'Open STL: select Box only for a simple container, or choose a split tooling workflow. No net silicone estimate.',alternatives:['profile','vessel']};
 return {level:'neutral',text:'Topology precheck passed. Generation still checks geometry and does not guarantee physical release.',alternatives:[]};
}
