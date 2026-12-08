import test from "node:test";
import assert from "node:assert/strict";
import {cargoDefaults,cargoParts,cargoSTL,cargoVolume,validateCargo} from "../src/lib/cargo.ts";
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
