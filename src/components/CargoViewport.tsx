"use client";
import {useEffect,useRef,useState} from "react";
import type {Triangle,V} from "@/lib/cargo";
export type PreviewObject={triangles:Triangle[];offset:V;color:string;ghost:boolean};
type Props={objects:PreviewObject[];center:V;rotation:number;elevation:number;zoom:number;onOrbit:(az:number,el:number)=>void;onZoom:(zoom:number)=>void};
const vertexSource=`
attribute vec3 aPosition;
attribute vec3 aColor;
uniform vec3 uCenter;
uniform vec2 uAz;
uniform vec2 uEl;
uniform vec3 uScale;
varying vec3 vColor;
void main(){
 vec3 p=aPosition-uCenter;
 float a=p.x*uAz.x-p.y*uAz.y;
 float b=p.x*uAz.y+p.y*uAz.x;
 float z=p.z*uEl.y-b*uEl.x;
 gl_Position=vec4(a*uScale.x,(p.z*uEl.x+b*uEl.y)*uScale.y,-z*uScale.z,1.0);
 vColor=aColor;
}`;
const fragmentSource=`
precision mediump float;
varying vec3 vColor;
void main(){gl_FragColor=vec4(vColor,1.0);}
`;
type Renderer={gl:WebGLRenderingContext;program:WebGLProgram;buffer:WebGLBuffer;pos:number;col:number;center:WebGLUniformLocation|null;az:WebGLUniformLocation|null;el:WebGLUniformLocation|null;scale:WebGLUniformLocation|null};
const background=[11/255,28/255,44/255];
function rgb(s:string){return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);}
function createRenderer(canvas:HTMLCanvasElement):Renderer{
 const gl=canvas.getContext("webgl",{alpha:false,antialias:true,depth:true});
 if(!gl)throw Error("WebGL is niet beschikbaar.");
 function shader(type:number,source:string){
  const sh=gl!.createShader(type);if(!sh)throw Error("Shader niet beschikbaar.");
  gl!.shaderSource(sh,source);gl!.compileShader(sh);
  if(!gl!.getShaderParameter(sh,gl!.COMPILE_STATUS))throw Error(gl!.getShaderInfoLog(sh)||"Shaderfout");
  return sh;
 }
 const vs=shader(gl.VERTEX_SHADER,vertexSource),fs=shader(gl.FRAGMENT_SHADER,fragmentSource),program=gl.createProgram();
 if(!program)throw Error("3D-programma niet beschikbaar.");
 gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
 gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("3D-programma kon niet worden gekoppeld.");
 const buffer=gl.createBuffer();if(!buffer)throw Error("3D-buffer niet beschikbaar.");
 return {gl,program,buffer,pos:gl.getAttribLocation(program,"aPosition"),col:gl.getAttribLocation(program,"aColor"),center:gl.getUniformLocation(program,"uCenter"),az:gl.getUniformLocation(program,"uAz"),el:gl.getUniformLocation(program,"uEl"),scale:gl.getUniformLocation(program,"uScale")};
}
export default function CargoViewport({objects,center,rotation,elevation,zoom,onOrbit,onZoom}:Props){
 const canvas=useRef<HTMLCanvasElement>(null),renderer=useRef<Renderer|null>(null);
 const [error,setError]=useState(""),[size,setSize]=useState([1,1]),[generation,setGeneration]=useState(0);
 const drag=useRef<{x:number;y:number;az:number;el:number}|null>(null);
 useEffect(()=>{
  const el=canvas.current;if(!el)return;
  const init=()=>{try{renderer.current=createRenderer(el);setError("");setGeneration(n=>n+1)}catch(e){setError(e instanceof Error?e.message:"3D-fout")}};
  init();
  const resize=()=>{const r=el.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,2);setSize([Math.max(1,Math.round(r.width*d)),Math.max(1,Math.round(r.height*d))])};
  const observer=new ResizeObserver(resize);observer.observe(el);resize();
  const lost=(e:Event)=>{e.preventDefault();renderer.current=null;setError("3D-context verloren.")};
  el.addEventListener("webglcontextlost",lost);el.addEventListener("webglcontextrestored",init);
  return ()=>{observer.disconnect();el.removeEventListener("webglcontextlost",lost);el.removeEventListener("webglcontextrestored",init);const r=renderer.current;if(r){r.gl.deleteBuffer(r.buffer);r.gl.deleteProgram(r.program)}renderer.current=null};
 },[]);
 useEffect(()=>{
  const el=canvas.current,r=renderer.current;if(!el||!r)return;
  const {gl}=r;el.width=size[0];el.height=size[1];gl.viewport(0,0,...size as [number,number]);
  gl.useProgram(r.program);gl.bindBuffer(gl.ARRAY_BUFFER,r.buffer);
  gl.enableVertexAttribArray(r.pos);gl.vertexAttribPointer(r.pos,3,gl.FLOAT,false,24,0);
  gl.enableVertexAttribArray(r.col);gl.vertexAttribPointer(r.col,3,gl.FLOAT,false,24,12);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  gl.clearColor(...background as [number,number,number],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const az=rotation*Math.PI/180,ev=elevation*Math.PI/180;
  const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(ev),se=Math.sin(ev);
  let extent=1,depth=1;
  for(const o of objects)for(const t of o.triangles)for(const p of t){
   const x=p[0]+o.offset[0]-center[0],y=p[1]+o.offset[1]-center[1],z=p[2]+o.offset[2]-center[2];
   const a=x*ca-y*sa,b=x*sa+y*ca;
   extent=Math.max(extent,Math.abs(a)*Math.min(1,size[1]/size[0]),Math.abs(z*ce+b*se)*Math.min(1,size[0]/size[1]));
   depth=Math.max(depth,Math.abs(z*se-b*ce));
  }
  const scale=zoom/(extent*1.13),aspect=size[0]/size[1];
  gl.uniform3f(r.center,...center);gl.uniform2f(r.az,ca,sa);gl.uniform2f(r.el,ce,se);
  gl.uniform3f(r.scale,scale*Math.min(1,1/aspect),scale*Math.min(1,aspect),.95/depth);
  // Ghosts are opaque muted silhouettes with true depth occlusion, not stacked transparent triangles.
  for(const ghost of [true,false]){
   if(!ghost)gl.clear(gl.DEPTH_BUFFER_BIT);
   const data:number[]=[];
   for(const o of objects){if(o.ghost!==ghost)continue;const base=rgb(o.color);
    for(const [a,b,c] of o.triangles){
     const u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k]);
     const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;
     const shade=.64+.36*Math.max(0,(n[0]*.35-n[1]*.45+n[2]*.82)/l);
     const color=base.map((v,k)=>ghost?background[k]*.77+v*shade*.23:v*shade);
     for(const p of [a,b,c])data.push(p[0]+o.offset[0],p[1]+o.offset[1],p[2]+o.offset[2],...color);
    }
   }
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
   gl.drawArrays(gl.TRIANGLES,0,data.length/6);
  }
 },[objects,center,rotation,elevation,zoom,size,generation]);
 return <div style={{width:"100%",position:"relative"}}>
 <canvas ref={canvas} role="img" aria-label="3D preview: sleep om te draaien" style={{width:"100%",height:"clamp(300px,48vw,560px)",display:"block",touchAction:"none",cursor:"grab"}}
 onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,az:rotation,el:elevation}}}
 onPointerMove={e=>{const p=drag.current;if(p)onOrbit(((p.az+(e.clientX-p.x)*.6+180)%360+360)%360-180,Math.max(0,Math.min(80,p.el+(e.clientY-p.y)*.45)))}}
 onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}
 onWheel={e=>onZoom(Math.max(.5,Math.min(2.5,zoom*Math.exp(-e.deltaY*.001))))}/>
 {error&&<div className="validation-error" role="status">{error} STL-export blijft beschikbaar.</div>}
 </div>
}
