"use client";
import {useMemo,useState,useRef} from "react";
import Link from "next/link";
import {cargoDefaults,cargoParts,cargoSTL,cargoVolume,cargoConnections,cargoCalibration,type CargoSettings,type Triangle,type V} from "@/lib/cargo";
import {createZip} from "@/lib/zip";
import {PETG_DENSITY_G_CM3,MATERIAL_EUR_PER_GRAM} from "@/lib/material-estimate";
import {REFERENCE_PRINT_MINUTES,REFERENCE_PRINT_VOLUME_MM3,formatPrintMinutes} from "@/lib/print-time";

const fields=[["width","Breedte",1],["height","Hoogte",1],["depth","Diepte",1],["wall","Wanddikte",.1],["clearance","Speling",.05]] as const;
const options=[["mount","Sleutelgaten voor wandmontage"],["side","Verbindingsclips links/rechts"],["stack","Verbindingsclips boven/onder"],["ribs","Cargo-ribbels op voorzijde"],["label","Papieren labelhouder"]] as const;
function download(data:ArrayBuffer,name:string,type:string){
 const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function CargoDesigner(){
 const [s,setS]=useState<CargoSettings>(cargoDefaults),[extension,setExtension]=useState(40),[ghost,setGhost]=useState(true),[rotation,setRotation]=useState(32),[elevation,setElevation]=useState(24),[exploded,setExploded]=useState(false),[color,setColor]=useState("#38ccb0");
 const result=useMemo(()=>{try{return {model:cargoParts(s),error:null}}catch(e){return {model:null,error:e instanceof Error?e.message:"Ongeldige geometrie"}}},[s]);
 const model=result.model;
 const drag=useRef<{x:number;y:number;az:number;el:number}|null>(null);
 const connection=model?cargoConnections(s):null;
 const [density,setDensity]=useState(PETG_DENSITY_G_CM3);
 const volume=model?.parts.reduce((sum,p)=>sum+cargoVolume(p.triangles),0)??0;
 const scene=useMemo(()=>{
 if(!model)return [];
 const objects:{triangles:Triangle[];offset:V;color:string;ghost:boolean}[]=[];
 const {width:w,height:h,depth:d}=s;
 const shift=-(model.drawerDepth+8)*extension/100-(exploded?25:0);
 const housing=model.parts[0].triangles,drawer=model.parts[1].triangles;
 if(ghost)for(const [x,z] of [[-w,0],[w,0],[0,-h],[0,h]]){
 objects.push({triangles:housing,offset:[x,0,z],color:"#8ca7b7",ghost:true});
 objects.push({triangles:drawer,offset:[x+model.drawerOffset[0],0,z+model.drawerOffset[2]],color:"#8ca7b7",ghost:true});
 }
 objects.push({triangles:housing,offset:[0,0,0],color:"#50697d",ghost:false});
 objects.push({triangles:drawer,offset:[model.drawerOffset[0],shift,model.drawerOffset[2]],color,ghost:false});
 if(exploded)model.parts.slice(2).forEach((p,i)=>objects.push({triangles:p.triangles,offset:[w/2+i*20,-d-35,-15],color:"#e6b96b",ghost:false}));
 const az=rotation*Math.PI/180,el=elevation*Math.PI/180;
 const proj=([x,y,z]:V):V=>{x-=w/2;y-=d/2;z-=h/2;const a=x*Math.cos(az)-y*Math.sin(az),b=x*Math.sin(az)+y*Math.cos(az);return [a,-z*Math.cos(el)-b*Math.sin(el),z*Math.sin(el)-b*Math.cos(el)]};
 const out:{p:V[];depth:number;color:string;ghost:boolean;shade:number}[]=[];
 for(const o of objects)for(const t of o.triangles){
 const p=t.map(v=>proj(v.map((n,k)=>n+o.offset[k]) as V));
 const cross=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]);
 if(cross>=0)continue;
 const a=t[0],b=t[1],c=t[2],u=b.map((v,k)=>v-a[k]),v=c.map((n,k)=>n-a[k]);
 const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
 const len=Math.hypot(...n)||1;
 out.push({p,depth:p.reduce((q,v)=>q+v[2],0)/3,color:o.color,ghost:o.ghost,shade:.72+.25*Math.max(0,(n[0]*.4-n[1]*.5+n[2]*.75)/len)});
 }
 return out.sort((a,b)=>Number(b.ghost)-Number(a.ghost)||a.depth-b.depth);
 },[model,s,extension,ghost,rotation,elevation,exploded,color]);
 const span=scene.reduce((m,t)=>t.p.reduce((n,p)=>Math.max(n,Math.abs(p[0]),Math.abs(p[1])),m),1)*1.1;
 function set<K extends keyof CargoSettings>(k:K,v:CargoSettings[K]){setS(old=>({...old,[k]:v}))}
 return <main className="wrap">
 <header><div><div className="eyebrow">PERRY3D · PARAMETRISCH ONTWERP</div><h1>Cargo Box Editor</h1><p>Ontwerp één modulaire box met een uitneembare lade.</p></div><Link href="/" style={{color:"#38ccb0"}}>← Lade Editor</Link></header>
 <div className="workspace"><section className="panel"><h2>3D assemblage</h2>
 <div className="canvas"><svg role="img" aria-label="3D preview van gegenereerde box en voorbeeldburen" viewBox={[-span,-span,2*span,2*span].join(" ")} style={{maxHeight:560,touchAction:"none",cursor:"grab"}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,az:rotation,el:elevation}}} onPointerMove={e=>{const p=drag.current;if(!p)return;setRotation(((p.az+(e.clientX-p.x)*.6+180)%360+360)%360-180);setElevation(Math.max(0,Math.min(80,p.el+(e.clientY-p.y)*.45)))}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}>
 {scene.map((f,i)=><polygon key={i} points={f.p.map(p=>p.slice(0,2).join(",")).join(" ")} fill={f.color} opacity={f.ghost ? .13 : 1} style={{filter:"brightness("+f.shade+")"}}/>)}
 </svg></div>
 <div className="preview-legend"><span>● Actieve box</span><span style={{opacity:.6}}>◌ Voorbeeldboxen (geen export)</span></div>
 <div className="fields">
 <label className="field">Lade uitschuiven: {extension}%<input type="range" min="0" max="100" value={extension} onChange={e=>setExtension(+e.target.value)}/></label>
 <label className="field">Draaien: {rotation}°<input type="range" min="-180" max="180" value={rotation} onChange={e=>setRotation(+e.target.value)}/></label>
 <label className="field">Kijkhoek: {elevation}°<input type="range" min="0" max="80" value={elevation} onChange={e=>setElevation(+e.target.value)}/></label>
 <label className="field">Ladekleur<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label>
 </div><div className="actions" style={{marginTop:12}}><button onClick={()=>setGhost(!ghost)}>{ghost?"Verberg":"Toon"} voorbeeldboxen</button><button onClick={()=>setExploded(!exploded)}>{exploded?"Assemblage":"Exploded view"}</button><button onClick={()=>{setRotation(180);setElevation(15)}}>Achterzijde</button><button onClick={()=>{setRotation(32);setElevation(24)}}>Standaard zicht</button></div>
 <div className="metrics"><span>Links / rechts</span><strong style={{color:connection?.side?"#71f3d6":"#ffc2b0"}}>{connection?.side?"Nominale passing":"Geen aansluiting"}</strong></div><div className="metrics"><span>Boven / onder</span><strong style={{color:connection?.stack?"#71f3d6":"#ffc2b0"}}>{connection?.stack?"Nominale passing":"Geen aansluiting"}</strong></div><p className="hint">Voorbeeldburen hebben dezelfde afmetingen. Aansluitingen zijn geometrische voorbeelden, geen bewezen belastbare verbindingen. {s.side?"Zijclips geselecteerd.":"Geen zijclips."} {s.stack?"Stapelclips geselecteerd.":"Geen stapelclips."} Passing nog niet fysiek getest.</p>
 </section><div className="side"><section className="panel"><h2>Afmetingen (mm)</h2><div className="fields">{fields.map(([k,label,step])=><label className="field" key={k}>{label}<input type="number" step={step} value={Number.isFinite(s[k])?s[k]:""} onChange={e=>set(k,e.target.valueAsNumber)}/></label>)}</div>
 <h2 style={{marginTop:22}}>Opties</h2>{options.map(([k,label])=><label key={k} style={{display:"flex",gap:10,alignItems:"center",margin:"12px 0",fontSize:14}}><input type="checkbox" checked={s[k]} onChange={e=>set(k,e.target.checked)}/>{label}</label>)}
 {result.error&&<div className="validation-error">{result.error}</div>}
 <p className="hint">{model&&s.label? "Papieren label: "+model.labelWidth.toFixed(1)+" × "+model.labelHeight+" mm. ":""}Speling per zijde. De lade kan volledig worden verwijderd. Prototype: bevestigingsclips en wandmontage vereisen testprints.</p></section>
 <section className="panel"><h2>STL export</h2><div className="metrics"><span>Materiaalvolume</span><strong>{(volume/1000).toFixed(1)} cm³</strong></div><label className="field" style={{marginTop:12}}>PETG-dichtheid (g/cm³)<input type="number" min=".1" max="3" step=".01" value={Number.isFinite(density)?density:""} onChange={e=>setDensity(e.target.valueAsNumber)}/></label>
 <div className="metrics"><span>Massieve PETG schatting</span><strong>{density>0?(volume/1000*density).toFixed(1)+" g":"–"}</strong></div>
 <div className="material-total"><span>Materiaalkosten (€15/kg)</span><strong>{density>0?new Intl.NumberFormat("nl-NL",{style:"currency",currency:"EUR"}).format(volume/1000*density*MATERIAL_EUR_PER_GRAM):"–"}</strong><span>Massieve geometrie, geen slicerberekening.</span></div>
 <div className="printtime-summary"><span>Indicatieve printtijd</span><strong>{formatPrintMinutes(volume/REFERENCE_PRINT_VOLUME_MM3*REFERENCE_PRINT_MINUTES)}</strong><span>Op basis van het Lade Editor referentiemodel; werkelijke tijd kan afwijken.</span></div>
 <button className="primary" disabled={!model} onClick={()=>model&&download(createZip(model.parts.map(p=>({name:p.name+".stl",data:cargoSTL(p.triangles)}))),"cargo-box.zip","application/zip")}>Download alle STL-bestanden (ZIP)</button>
 <div className="bin-download-list">{model?.parts.map(p=><div className="bin-download-row" key={p.name}><div className="bin-download-info"><strong>{({"housing":"Behuizing","drawer":"Lade","side-clip":"Zijclip","stack-clip":"Stapelclip"} as Record<string,string>)[p.name]}</strong><span>{p.name}.stl</span></div><button onClick={()=>download(cargoSTL(p.triangles),p.name+".stl","model/stl")}>STL</button></div>)}</div>
 <button style={{width:"100%"}} onClick={()=>download(createZip(cargoCalibration().map(p=>({name:p.name+".stl",data:cargoSTL(p.triangles)}))),"cargo-calibration.zip","application/zip")}>Download kleine clip-passingtest (ZIP)</button>
 <p className="hint">Alleen de centrale box en geselecteerde clips worden geëxporteerd. De voorbeeldboxen tellen niet mee.</p></section></div></div>
 <footer>Perry3D · Gratis, deterministische geometrie · Experimenteel prototype</footer></main>
}
