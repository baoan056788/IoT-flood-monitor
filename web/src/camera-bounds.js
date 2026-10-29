// Conservative camera envelopes around the retained GLB, not a mesh replacement.
export function constrainCamera(p){
 p.y=Math.max(.25,p.y);
 const blocks=[[-6,6,3.32,9.35,-4.8,4.65],[-10,-5.5,.25,3.4,-7,1],[5.5,9,.25,3.4,-6,4.5],[-10,10,.25,3.4,-8,-4.4]];
 for(const [x0,x1,y0,y1,z0,z1] of blocks){if(p.x>x0&&p.x<x1&&p.y>y0&&p.y<y1&&p.z>z0&&p.z<z1){const exits=[{d:p.x-x0,k:'x',v:x0-.08},{d:x1-p.x,k:'x',v:x1+.08},{d:p.y-y0,k:'y',v:y0-.08},{d:y1-p.y,k:'y',v:y1+.08},{d:p.z-z0,k:'z',v:z0-.08},{d:z1-p.z,k:'z',v:z1+.08}];exits.sort((a,b)=>a.d-b.d);p[exits[0].k]=exits[0].v;}}
 p.y=Math.max(.25,p.y);return p;
}
