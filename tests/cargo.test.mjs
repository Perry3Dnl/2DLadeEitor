import test from "node:test";
import assert from "node:assert/strict";
import {cargoDefaults,cargoParts,cargoSTL,cargoVolume,validateCargo,cargoConnections,cargoCalibration} from "../src/lib/cargo.ts";
function closed(tris){
 const edges=new Map();
 for(const t of tris)for(let i=0;i<3;i++){
 const a=t[i].join(","),b=t[(i+1)%3].join(","),key=[a,b].sort().join("|");
 const old=edges.get(key)??[0,0];old[0]++;old[1]+=a<b?1:-1;edges.set(key,old);
 }
 return [...edges.values()].every(([count,balance])=>count===2&&balance===0);
}
test("cargo parts are closed, oriented and have valid binary STL sizes",()=>{
 for(const size of [45,80,150,250])for(const features of [true,false]){
 const parts=cargoParts({...cargoDefaults,width:size,height:size,depth:size,mount:features,side:features,stack:features,ribs:features}).parts;
 for(const p of parts){assert.ok(closed(p.triangles),p.name);assert.ok(cargoVolume(p.triangles)>0);assert.equal(cargoSTL(p.triangles).byteLength,84+50*p.triangles.length);}
 }
});
test("reject invalid dimensions",()=>assert.ok(validateCargo({...cargoDefaults,width:0})));
test("same parameters produce identical geometry",()=>assert.deepEqual(cargoParts(cargoDefaults),cargoParts(cargoDefaults)));

test("calibration meshes are closed and nominal tabs fit sockets",()=>{
 for(const p of cargoCalibration()){assert.ok(closed(p.triangles));assert.ok(cargoVolume(p.triangles)>0);}
 const fit=cargoConnections(cargoDefaults);assert.ok(fit.side&&fit.stack);assert.ok(Object.values(fit.clearance).every(v=>v>0));
 assert.equal(cargoConnections({...cargoDefaults,side:false}).side,false);
});
test("label holder optional and all feature combinations produce closed parts",()=>{
 for(let mask=0;mask<32;mask++){
 const s={...cargoDefaults,mount:!!(mask&1),side:!!(mask&2),stack:!!(mask&4),ribs:!!(mask&8),label:!!(mask&16)};
 const model=cargoParts(s);
 for(const p of model.parts)assert.ok(closed(p.triangles),p.name+" mask "+mask);
 assert.equal(model.labelWidth>0,s.label);
 }
});
