import {binarySTL} from "./stl.ts";
export type V=[number,number,number];
export type Triangle=[V,V,V];
export type CargoSettings={width:number;height:number;depth:number;wall:number;clearance:number;mount:boolean;side:boolean;stack:boolean;ribs:boolean;label:boolean};
export const cargoDefaults:CargoSettings={width:80,height:70,depth:100,wall:2.4,clearance:.35,mount:true,side:true,stack:true,ribs:true,label:true};
export function validateCargo(s:CargoSettings){
 if(![s.width,s.height,s.depth,s.wall,s.clearance].every(Number.isFinite))return "Ongeldige maat.";
 if(s.width<45||s.height<45||s.depth<45||Math.max(s.width,s.height,s.depth)>250)return "Afmetingen: 45–250 mm.";
 if(s.wall<2||s.wall>5||s.clearance<.2||s.clearance>1)return "Wand: 2–5 mm; speling: 0,2–1 mm.";
 return null;
}
type Block=[number,number,number,number,number,number];
// Exact union of axis-aligned blocks; shared internal faces are omitted.
export function solid(add:Block[],cut:Block[]=[]):Triangle[]{
 const axes=[0,1,2].map(k=>Array.from(new Set([...add,...cut].flatMap(b=>[b[k],b[k+3]]))).sort((a,b)=>a-b));
 const [X,Y,Z]=axes, nx=X.length-1,ny=Y.length-1,nz=Z.length-1;
 const cells=new Set<string>(),key=(i:number,j:number,k:number)=>[i,j,k].join(",");
 const inside=(b:Block,x:number,y:number,z:number)=>x>b[0]&&x<b[3]&&y>b[1]&&y<b[4]&&z>b[2]&&z<b[5];
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
 const p:V=[(X[i]+X[i+1])/2,(Y[j]+Y[j+1])/2,(Z[k]+Z[k+1])/2];
 if(add.some(b=>inside(b,...p))&&!cut.some(b=>inside(b,...p)))cells.add(key(i,j,k));
 }
 const out:Triangle[]=[];
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
 if(!cells.has(key(i,j,k)))continue;
 const a:V=[X[i],Y[j],Z[k]],b:V=[X[i+1],Y[j],Z[k]],c:V=[X[i+1],Y[j+1],Z[k]],d:V=[X[i],Y[j+1],Z[k]],e:V=[X[i],Y[j],Z[k+1]],f:V=[X[i+1],Y[j],Z[k+1]],g:V=[X[i+1],Y[j+1],Z[k+1]],h:V=[X[i],Y[j+1],Z[k+1]];
 const faces:[number,number,number,V,V,V,V][]=[[-1,0,0,a,e,h,d],[1,0,0,b,c,g,f],[0,-1,0,a,b,f,e],[0,1,0,d,h,g,c],[0,0,-1,a,d,c,b],[0,0,1,e,f,g,h]];
 for(const [di,dj,dk,p,q,r,u] of faces)if(!cells.has(key(i+di,j+dj,k+dk)))out.push([p,q,r],[p,r,u]);
 }return out;
}
export function cargoParts(s:CargoSettings){
 const error=validateCargo(s);if(error)throw Error(error);
 const {width:w,depth:d,height:h,wall:t,clearance:c}=s;
 // Front is y=0. Housing printed on its back; rear slots may require bridging.
 const back=t+(s.mount?2:0);
 const add:Block[]=[[0,0,0,w,d,h]],cut:Block[]=[[t,-1,t,w-t,d-back,h-t]];
 // Rectangular keyhole profile: wide entry below a narrow retaining slot.
 if(s.mount)for(const x of [w/4,3*w/4]){
 add.push([x-7,d-t-2,h-27,x+7,d,h-3]);
 cut.push([x-4,d-t-3,h-23,x+4,d+1,h-15],[x-2,d-t-3,h-15,x+2,d+1,h-7]);
 }
 // External front-access connector sockets: paired tabs on a removable U clip.
 // Sockets are in reinforced front flanges, outside the drawer cavity.
 if(s.side)for(const x of [0,w-6]){
 add.push([x,0,h/2-9,x+6,10,h/2+9]);
 cut.push([x+1,0,h/2-6,x+5,7,h/2+6]);
 }
 if(s.stack)for(const z of [0,h-6]){
 add.push([w/2-9,0,z,w/2+9,10,z+6]);
 cut.push([w/2-6,0,z+1,w/2+6,7,z+5]);
 }
 // Raised continuous floor supports the drawer through the front opening.
 const insetX=s.side?6:t,insetZ=s.stack?6:t;
 if(s.stack){
  add.push([t,0,t,w-t,d-t,insetZ]);
  cut[0]=[t,-1,insetZ,w-t,d-back,h-t];
 }
 const dw=w-2*(insetX+c),dd=d-back-c-(s.mount?3:0),dh=h-2*insetZ-c;
 const drawerAdd:Block[]=[[0,0,0,dw,dd,dh]],drawerCut:Block[]=[[t,t,t,dw-t,dd-t,dh+1]];
 // External pull handle and ribs (all joined to the front wall).
 drawerAdd.push([dw/2-12,-6,dh-10,dw/2+12,1,dh-6]);
 if(s.ribs)for(let x=5;x<dw-5;x+=8)drawerAdd.push([x,-1.2,5,x+2,1,s.label?dh-20:dh-14]);
 // Open-top paper label pocket: front lip, bottom and side guides.
 const labelW=Math.min(48,dw-8),lx=(dw-labelW)/2,lz=dh-20;
 if(s.label){
  drawerAdd.push([lx,-3,lz,lx+labelW,1,lz+2],
   [lx,-3,lz,lx+2,1,lz+8],[lx+labelW-2,-3,lz,lx+labelW,1,lz+8],
   [lx,-3,lz,lx+labelW,-2,lz+5]);
 }
 const housing=solid(add,cut),drawer=solid(drawerAdd,drawerCut);
 // Socket centers are 6 mm apart when adjacent housings touch.
 const clip=()=>solid([[0,-2,0,9.4,0,11],[0,0,0,3.4,6.5,11],[6,0,0,9.4,6.5,11]]);
 const parts=[{name:"housing",triangles:housing},{name:"drawer",triangles:drawer}];
 if(s.side)parts.push({name:"side-clip",triangles:clip()});
 if(s.stack)parts.push({name:"stack-clip",triangles:clip()});
 return {parts,labelWidth:s.label?labelW-4:0,labelHeight:s.label?6:0,drawerOffset:[insetX+c,0,insetZ] as V,drawerDepth:dd};
}
// Same-size neighbors meet flush. Tabs fit the rectangular sockets with nominal clearances.
export function cargoConnections(s:CargoSettings){
 const error=validateCargo(s);if(error)throw Error(error);
 const tabWidth=3.4,tabHeight=11,tabDepth=6.5;
 const clearance={width:4-tabWidth,height:12-tabHeight,depth:7-tabDepth};
 const fits=Object.values(clearance).every(v=>v>0);
 return {side:s.side&&fits,stack:s.stack&&fits,clearance};
}
export function cargoCalibration(){
 // Two sockets on a small printable coupon, same cross section as the housing.
 const coupon=solid([[0,0,0,12,10,18]],[[1,0,3,5,7,15],[7,0,3,11,7,15]]);
 const clip=solid([[0,-2,0,9.4,0,11],[0,0,0,3.4,6.5,11],[6,0,0,9.4,6.5,11]]);
 return [{name:"calibration-sockets",triangles:coupon},{name:"calibration-clip",triangles:clip}];
}
export function cargoVolume(tris:Triangle[]){return Math.abs(tris.reduce((sum,[a,b,c])=>sum+(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6,0))}
export function cargoSTL(tris:Triangle[]){const min=tris.reduce((m,t)=>t.reduce((a,v)=>a.map((n,k)=>Math.min(n,v[k])),m),[Infinity,Infinity,Infinity]);return binarySTL(tris.map(t=>t.map(v=>v.map((n,k)=>n-min[k]) as V) as Triangle))}
