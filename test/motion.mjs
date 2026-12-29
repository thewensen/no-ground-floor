// node test/motion.mjs out scene [frames fps w h who options] : films people or animals moving in a street, for looking at.
// Scenes: walk front stop turn idle wave | quad:cat:0.9[:stop|turn|jump|sit]
import { open } from './serve.mjs'; import fs from 'fs'; const [, , out, scene = 'walk', frames = '8', fps = '8', w = '300', h = '420', who = '0', extra = '{}'] = process.argv, E = JSON.parse(extra);
const html = `<!DOCTYPE html><meta charset=utf-8><link rel=icon href="data:,"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas id=c></canvas><script type=module>
import {createCity} from './city.js';import {View} from './render.js';import {locals} from './people.js';import {herd} from './herd.js';
let G,Z;try{G=await import('./gait.js')}catch{}try{Z=await import('./paws.js')}catch{} // without them it films the version before
const c=createCity(6000),v=new View(document.getElementById('c'));let scene,P,o,A,ag,ex;
window.go=async(sc,who,e0)=>{scene=sc;ex=e0;v.size(innerWidth,innerHeight,ex.dpr||1);v.city=c;v.budget={bytes:9e9,tris:9e9};v.trim=1;v.bytes=0;v.tris=0;v.inbox=[];v.now=0;v.radius=70;v.shadow(1024);await v.load('s');v.weather={hour:ex.hour||13};
 const [X,Y,Zz]=[36,8,19];v.air(X+.5,Y,Zz+.5,true);let k=0;while(v.around(X,Y,Zz,0,1e9)&&k++<9);if(v.sun)v.sun.at=null;v.u.far.value=80;const pool=[];for(let q=0;q<49;q++)for(const e of locals(c,X+q%7-3,Y,Zz+(q/7|0)-3).people)pool.push(e);P=pool.filter(e=>!ex.prop===!e.look.prop||ex.any);o=who.split(',').map(i=>P[i%P.length]);
 if(sc.startsWith('quad')){const kind=sc.split(':')[1];for(let q=0;q<900&&!A;q++){const h=herd(c,X+q%30-15,Y,Zz+(q/30|0)-15).find(e=>e.wild===kind);if(h){A=h;if(ex.pale)A.look={...A.look,pattern:0,lit:[0,0,0],cover:null,cols:[[.62,.5,.36],[.8,.74,.64],[.5,.38,.26],[.1,.08,.07]]}}}}return [pool.length,o.map(e=>e.name)]};
const col=a=>a.map(q=>q/255),x0=3.4,z0=26;
window.frame=(i,fps)=>{const sub=Math.max(1,Math.round(60/fps)),dt=1/fps/sub,L=[],kind=scene.split(':')[0];let cam;
 if(kind==='quad'){const [,K,sp0,mode='']=scene.split(':'),sp=+sp0;ag||={ph:0,yaw:Math.PI/2,walk:0,run:0,x:x0,y:0,z:0,v:0,t:0,gait:Z?.newPaws()};
  for(let s=0;s<sub;s++){ag.t+=dt;const vv=mode==='stop'?(ag.t%4<2.2?sp:0):sp;ag.v+=(vv-ag.v)*Math.min(1,dt*5);if(mode==='turn')ag.yaw+=dt*1.6;ag.x+=Math.sin(ag.yaw)*ag.v*dt;ag.z+=Math.cos(ag.yaw)*ag.v*dt;
   let air=false,vy=0;if(mode==='jump'){const u=ag.t%1.9;if(u>.7&&u<1.6){air=true;vy=4.5-9.9*(u-.7);ag.y=Math.max(0,4.5*(u-.7)-4.95*(u-.7)**2)}else ag.y=0}
   if(ag.gait)Z.paw(ag.gait,dt,K,A.size,ag.x,ag.z,ag.yaw,{air,vy});const [st,fast]={cat:[.62,3.4],dog:[1.05,4],deer:[1.75,5]}[K];ag.walk+=((air?.85:Math.min(1,ag.v))-ag.walk)*Math.min(1,dt*9);ag.run+=((ag.v>fast||air?1:0)-ag.run)*Math.min(1,dt*6);ag.ph+=(air?5:ag.v/(st*(1+ag.run*.9))*6.283)*dt}
  const far=(K==='deer'?4.2:K==='cat'?1.35:2.3)*(ex.far||1),sit=mode==='sit'?Math.min(1,ag.t):0;v.people([]);v.beasts([{kind:K,x:ag.x,y:ag.y,z:z0+ag.z,yaw:ag.yaw,pitch:0,roll:0,size:A.size,dist:2,lum:[1,.7,.2,.8],look:A.look,pose:{ph:ag.ph,walk:ag.walk,run:ag.run,t:ag.t,look:0,nod:0,tilt:0,sit,low:0,wag:K==='dog'?1:0,flag:0,gait:ag.gait}}]);
  v.cam.fov=36;v.cam.updateProjectionMatrix();v.draw([ag.x,(K==='deer'?1.0:K==='cat'?.34:.6)+ag.y*.8,z0+ag.z-far],0,-.07);return}
 const row=kind==='idle'||kind==='wave';o.forEach((e,j)=>{const S=(o[j].S||={x:x0+.6,z:z0,yaw:row?Math.PI:Math.PI/2,yv:0,t:0,g:G&&G.newGait(e.look.folk.seed,e.tall)});
  for(let s=0;s<sub;s++){S.t+=dt;let to=row?Math.PI:Math.PI/2;const pace=ex.pace||1.05;if(kind==='walk'||kind==='front')S.x+=pace*dt;else if(kind==='stop'){const u=S.t%6;S.x=x0+.6+(G?G.eased(u,3.2,3.2):Math.min(3.2,u))}else if(kind==='turn')to=Math.PI/2+(S.t%4>1?-2.2:0);
   if(G){G.swivel(S,to,dt);G.walk(S.g,dt,S.x,S.z,S.yaw)}else S.yaw+=Math.atan2(Math.sin(to-S.yaw),Math.cos(to-S.yaw))*(1-Math.exp(-dt*6));S.ph=(S.ph||0)+(kind==='stop'&&S.t%6>3.2||kind==='turn'||row?0:pace)*dt*4.19/e.tall}
  const k=e.look;L.push({x:S.x+(row?j*.95:-j*(ex.back||0)),y:0,z:S.z+j*(ex.side||0),yaw:S.yaw,bird:false,air:false,dist:2.5,move:[S.ph,kind==='walk'||kind==='front'||kind==='stop'&&S.t%6<3.2?1:0,S.t+j*9,0],gait:S.g,dt:1/fps,wave:kind==='wave'&&S.t%3>.6?1:0,folk:k.folk,body:[e.tall,e.wide,0,0],has:[k.hat,k.hair,k.wear,k.prop],lum:[1,.7,.2,.8],cols:[k.skin,k.folk.colour,k.coat,k.legs,k.acc].map(col)});cam||=S});
 v.beasts([]);v.people(L);v.cam.fov=36;v.cam.updateProjectionMatrix();if(kind==='front')v.draw([cam.x+3.6,1.05,cam.z],-Math.PI/2,-.03);else v.draw([cam.x+(row?.475*(L.length-1):0),ex.eye||1.0,z0-3.4*(ex.far||1)],0,ex.eye?0:-.03)};
window.ready=1</script>`;
const { p, log, end } = await open({ width: +w, height: +h, page: '/m.html', extra: { '/m.html': html } }); await p.waitForFunction(() => window.ready).catch(() => console.log(log.slice(0, 5)));
console.log(JSON.stringify(await p.evaluate(a => go(...a), [scene, who, E]).catch(e => e.message.slice(0, 700)))); fs.mkdirSync(out, { recursive: true });
for (let i = 0; i < +frames; i++) { const e = await p.evaluate(a => frame(...a), [i, +fps]).catch(e => e.message.slice(0, 700)); if (e) { console.log(e); break; } await p.screenshot({ path: `${out}/${String(i).padStart(3, '0')}.png` }); }
console.log([...new Set(log.filter(l => /rror|INVALID/.test(l)))].slice(0, 3).join('\n').slice(0, 2500)); await end();
