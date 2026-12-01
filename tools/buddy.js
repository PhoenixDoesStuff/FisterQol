/* FisterQoL desktop buddy: a shimeji-style desktop pet that lives on top of the game.
   It walks, sits, dozes off, hops, climbs the sides of the screen and crawls along the top; drag it, throw it, click it.
   Bisty by default, or your own images: one per action (idle, walk, fall, climb...), each optional, GIFs loop forever.
   Replaces the 2.1 buddy; built into the runtime by tools/build-bundle.js. */
var fisterBuddy=(()=>{
const KEY=typeof BUDDY_KEY!=='undefined'?BUDDY_KEY:'fister-qol-buddy-v1',DBN='fister-qol-buddy',ST='img';
const DEF={enabled:true,kind:'bisty',size:80,onlyMenu:false,flip:true,wander:true,climb:true,facesLeft:false,inClips:true,customName:'',names:{},...(typeof BUDDY_DEFAULTS!=='undefined'?BUDDY_DEFAULTS:{})};

// Actions, in the order the settings list them. Each falls back along FALLBACK until it reaches one that has an image.
const ACTIONS=[
 ['idle','Idle','Standing around. Every other action falls back to this one.'],
 ['walk','Walk','Walking along the bottom of the screen.'],
 ['sit','Sit','Sitting down for a rest.'],
 ['sleep','Sleep','Dozing off after a while with nothing to do.'],
 ['ascend','Ascend','Going up: hopping, or thrown upwards.'],
 ['midair','Mid-air','The top of a jump, between going up and coming down.'],
 ['fall','Fall','Coming down.'],
 ['thrown','Thrown','Tumbling through the air after a hard throw.'],
 ['land','Land','A short moment right after landing.'],
 ['held','Held','Being dragged with the mouse.'],
 ['climb','Climb','Climbing up the left or right edge of the screen.'],
 ['hang','Ceiling','Crawling along the top of the screen.'],
 ['pet','Pet','Right after you click it.']];
const FALLBACK={walk:'idle',sit:'idle',sleep:'sit',ascend:'midair',fall:'midair',thrown:'midair',midair:'idle',land:'idle',held:'midair',climb:'walk',hang:'climb',pet:'idle'};
const LABEL=Object.fromEntries(ACTIONS.map(a=>[a[0],a[1]]));
// the main custom image lives under the old key, so images imported before 2.4.3 become the Idle image
const dbKey=a=>a==='idle'?'custom':'act:'+a;

let S=load();if(S.kind!=='custom')S.kind='bisty';if(!S.names||typeof S.names!=='object')S.names={};
let styleEl=null,raf=0,last=0,visible=false,started=false;
let acts={};                  // action -> object URL of its image
const probes=new Map();       // url -> <img> used to learn the picture's shape
const aspect=new Map();       // url -> height / width
const buddies=[];             // buddies[0] is the original; the rest are copies from "Call buddy"
const MAX_BUDDIES=30;
const listeners=new Set();

function load(){try{return {...DEF,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{return {...DEF};}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch{}}
function emit(){for(const f of listeners)try{f();}catch{}}
function set(k,v){S={...S,[k]:v};save();sync();emit();}

// ---------- image storage ----------
function db(){return new Promise((res,rej)=>{const r=indexedDB.open(DBN,1);r.onupgradeneeded=()=>r.result.createObjectStore(ST);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function idb(mode,fn){const d=await db();try{return await new Promise((res,rej)=>{const tx=d.transaction(ST,mode),q=fn(tx.objectStore(ST));tx.oncomplete=()=>res(q&&q.result);tx.onerror=()=>rej(tx.error);});}finally{d.close();}}
function setUrl(a,blob){if(acts[a]){const old=acts[a];probes.delete(old);aspect.delete(old);for(const b of buddies)b.forget(old);URL.revokeObjectURL(old);}if(blob){acts[a]=URL.createObjectURL(blob);probe(acts[a]);}else delete acts[a];}
async function loadCustom(){
  for(const [a] of ACTIONS){let b=null;try{b=await idb('readonly',s=>s.get(dbKey(a)));}catch{}setUrl(a,b||null);}
  emit();}
function probe(url){if(probes.has(url))return;const i=new Image();i.decoding='async';
  i.onload=()=>{aspect.set(url,i.naturalWidth&&i.naturalHeight?i.naturalHeight/i.naturalWidth:1);for(const b of buddies)b.reshape(url);};i.src=url;probes.set(url,i);}

// Animated GIF / WebP / PNG files carry their own repeat count, and many are saved to play only once.
// Rewrite that count to "forever" so every action image keeps looping.
function loopForever(bytes,type){
  const b=bytes,str=(o,n)=>String.fromCharCode(...b.subarray(o,o+n));
  try{
    if(type==='image/gif'&&str(0,4)==='GIF8'){
      const packed=b[10],gct=packed&0x80?3*(1<<((packed&7)+1)):0,start=13+gct;let p=start;
      while(p<b.length&&b[p]===0x21){
        if(b[p+1]===0xFF&&b[p+2]===11&&/^(NETSCAPE2\.0|ANIMEXTS1\.0)$/.test(str(p+3,11))&&b[p+14]===3&&b[p+15]===1){const o=b.slice();o[p+16]=0;o[p+17]=0;return o;}
        p+=2;while(p<b.length&&b[p])p+=b[p]+1;p++;}
      const ext=[0x21,0xFF,0x0B,...'NETSCAPE2.0'.split('').map(c=>c.charCodeAt(0)),0x03,0x01,0x00,0x00,0x00];
      const o=new Uint8Array(b.length+ext.length);o.set(b.subarray(0,start));o.set(ext,start);o.set(b.subarray(start),start+ext.length);return o;}
    if(type==='image/webp'&&str(0,4)==='RIFF'&&str(8,4)==='WEBP'){
      for(let p=12;p+8<=b.length;){const id=str(p,4),n=b[p+4]|b[p+5]<<8|b[p+6]<<16|b[p+7]<<24;
        if(id==='ANIM'){const o=b.slice();o[p+12]=0;o[p+13]=0;return o;}p+=8+n+(n&1);}}
    if((type==='image/png'||type==='image/apng')&&b[0]===0x89&&str(1,3)==='PNG'){
      for(let p=8;p+12<=b.length;){const n=(b[p]<<24|b[p+1]<<16|b[p+2]<<8|b[p+3])>>>0,id=str(p+4,4);
        if(id==='acTL'){const o=b.slice();o.fill(0,p+12,p+16);const c=crc32(o.subarray(p+4,p+8+n));o[p+8+n]=c>>>24;o[p+9+n]=c>>>16&255;o[p+10+n]=c>>>8&255;o[p+11+n]=c&255;return o;}
        if(id==='IDAT')break;p+=12+n;}}
  }catch{}
  return b;}
let crcT=null;
function crc32(d){if(!crcT){crcT=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;crcT[n]=c>>>0;}}
  let c=0xFFFFFFFF;for(const x of d)c=crcT[(c^x)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}

const TYPES=/^image\/(png|gif|webp|jpeg|svg\+xml|avif|apng)$/;
async function importAction(a,file){
  if(!file)return 'No file chosen.';
  if(!TYPES.test(file.type))return 'Pick a PNG, GIF, WebP, JPEG or SVG image.';
  if(file.size>12*1024*1024)return 'That image is over 12 MB.';
  try{const bytes=loopForever(new Uint8Array(await file.arrayBuffer()),file.type);const blob=new Blob([bytes],{type:file.type});
    await idb('readwrite',s=>s.put(blob,dbKey(a)));setUrl(a,blob);}catch(e){return 'Could not store the image: '+(e&&e.message||e);}
  const name=String(file.name).slice(0,80);S={...S,names:{...S.names,[a]:name},...(a==='idle'?{kind:'custom',customName:name}:{})};save();
  if(a==='idle'&&buddies[0])buddies[0].drop(innerWidth/2);sync();emit();return (a==='idle'?'Loaded ':LABEL[a]+': loaded ')+file.name+'.';}
const importImage=file=>importAction('idle',file);
async function removeAction(a){try{await idb('readwrite',s=>s.delete(dbKey(a)));}catch{}setUrl(a,null);
  const names={...S.names};delete names[a];S={...S,names,...(a==='idle'?{kind:'bisty',customName:''}:{})};save();sync();emit();}
const removeCustom=()=>removeAction('idle');
async function removeAllActions(){for(const [a] of ACTIONS)if(a!=='idle'&&acts[a])await removeAction(a);}

// ---------- DOM ----------
const CSS=`
.fister-qol-buddy{position:fixed;left:0;top:0;z-index:2147479500;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;will-change:transform;filter:drop-shadow(0 3px 2px #0004)}
.fister-qol-buddy.held{cursor:grabbing}
.fister-qol-buddy[hidden]{display:none}
.fister-qol-buddy .fqb-rot{position:absolute;transform-origin:50% 50%}
.fister-qol-buddy .fqb-art{width:100%;height:100%;transform-origin:50% 100%}
.fister-qol-buddy .fqb-art>img{transform-origin:50% 100%;width:100%;height:100%;display:block;pointer-events:none;-webkit-user-drag:none;object-fit:contain}
.fister-qol-buddy,.fister-qol-buddy .fqb-rot,.fister-qol-buddy .fqb-art,.fister-qol-buddy img{background:none!important;border:0!important;box-shadow:none!important;outline:0!important;border-radius:0!important}
.fister-qol-buddy.fx.walk .fqb-art>img{animation:fqbWaddle .34s ease-in-out infinite alternate}
.fister-qol-buddy.fx.held .fqb-art>img{animation:fqbDangle .5s ease-in-out infinite alternate}
.fister-qol-buddy.fx.happy .fqb-art>img{animation:fqbHop .3s ease-out 2}
.fister-qol-buddy.fx.sleep .fqb-art>img{animation:fqbBreathe 2.4s ease-in-out infinite}
.fister-qol-buddy.fx.sit .fqb-art>img{transform:scale(1.06,.86)}
@keyframes fqbWaddle{from{transform:rotate(-5deg) translateY(0)}to{transform:rotate(5deg) translateY(-3%)}}
@keyframes fqbDangle{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}
@keyframes fqbHop{50%{transform:translateY(-8%) scale(1.04,.96)}}
@keyframes fqbBreathe{0%,100%{transform:scale(1.06,.84)}50%{transform:scale(1.09,.8)}}
.fqb-heart{position:fixed;z-index:2147479501;pointer-events:none;font:20px/1 sans-serif;color:#ff6fb5;text-shadow:0 0 2px #fff,0 0 4px #fff;animation:fqbHeart 1s ease-out forwards}
.fqb-heart.z{font:italic 700 16px/1 sans-serif;color:#8fb3ff;animation-duration:1.8s}
@keyframes fqbHeart{from{transform:translate(0,0) scale(.6);opacity:1}to{transform:translate(var(--dx),-70px) scale(1.25);opacity:0}}
@media (prefers-reduced-motion:reduce){.fister-qol-buddy *{animation:none!important}}
`;
function build(){
  if(styleEl)return;
  styleEl=document.createElement('style');styleEl.id='fister-qol-buddy-style';styleEl.textContent=CSS;(document.head||document.documentElement).appendChild(styleEl);
  probe(BISTY_IMG);}

// ---------- which picture to show ----------
const custom=()=>S.kind==='custom'&&!!acts.idle;
function resolve(a){if(!custom())return {url:BISTY_IMG,name:'bisty',own:false};
  let x=a;while(x&&!acts[x])x=FALLBACK[x];x=x||'idle';return {url:acts[x],name:x,own:x===a};}
function shouldShow(){return !!(S.enabled&&document.body&&!document.hidden&&(!S.onlyMenu||!document.body.classList.contains('in-game')));}
const G=2600,BOUNCE=.52,WALL=.6,WALK=75,CLIMB=58,CRAWL=60;
const rnd=(a,b)=>a+Math.random()*(b-a);

// ---------- all buddies ----------
function sync(){
  if(!document.body)return;build();if(!buddies.length)buddies.push(makeBuddy());
  const show=shouldShow();
  if(show&&!visible){visible=true;for(const b of buddies)b.el.hidden=false;if(!buddies[0].dropped){buddies[0].dropped=true;buddies[0].drop();}last=performance.now();if(!raf)raf=requestAnimationFrame(tick);}
  else if(!show&&visible){visible=false;for(const b of buddies){b.el.hidden=true;b.hide();}}
  if(visible){const now=performance.now();for(const b of buddies)b.render(now);}}
function tick(now){raf=0;if(!visible)return;const dt=Math.min(1/30,Math.max(0,(now-last)/1000));last=now;
  for(const b of buddies){b.step(now,dt);b.render(now);}
  raf=requestAnimationFrame(tick);}
// "Call buddy": drop another copy of the buddy in from the top of the screen
function summon(){if(!document.body)return 'The page is not ready yet.';build();
  if(buddies.length>=MAX_BUDDIES)return "That's "+MAX_BUDDIES+' buddies, the most there can be.';
  buddies.push(makeBuddy());
  const b=buddies[buddies.length-1];b.dropped=true;b.drop(innerWidth*(.15+Math.random()*.7));
  if(visible){b.el.hidden=false;if(!raf){last=performance.now();raf=requestAnimationFrame(tick);}}
  emit();return buddies.length===1?'Here it comes.':buddies.length+' buddies.';}
// keep only the original buddy
function removeCopies(){const n=buddies.length-1;for(const b of buddies.splice(1))b.remove();emit();return n>0?(n===1?'Removed 1 copy.':'Removed '+n+' copies.'):'There are no copies.';}

// ---------- one buddy ----------
// Each buddy has its own element, position and state; settings and pictures are shared.
function makeBuddy(){
const el=document.createElement('div');el.className='fister-qol-buddy';el.hidden=!visible;el.title='Drag me, throw me. Click to pet.';el.setAttribute('role','img');el.setAttribute('aria-label','Desktop buddy');
const rot=document.createElement('div');rot.className='fqb-rot';const art=document.createElement('div');art.className='fqb-art';rot.appendChild(art);el.appendChild(rot);
if(!buddies.length)el.id='fister-qol-buddy';
document.body.appendChild(el);
const P={x:0,y:-200,vx:0,vy:0,w:80,h:80,ground:false,face:1,mode:'air',side:'l',dir:1,moving:true,squash:0,tilt:0,spin:0,thrown:false,
  next:0,held:null,samples:[],downAt:0,downX:0,downY:0,moved:0,happyUntil:0,landUntil:0,hardLanding:false,lastTouch:performance.now(),lastZ:0};
let shown={url:'',action:'idle',own:false,R:0,fx:1,iw:80,ih:80},drawn={sx:1,sy:1,tilt:0};
const imgs=new Map();
function imgFor(url){let i=imgs.get(url);if(!i){i=document.createElement('img');i.alt='';i.draggable=false;i.decoding='async';i.src=url;imgs.set(url,i);}return i;}
el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
el.addEventListener('dragstart',e=>e.preventDefault());el.addEventListener('contextmenu',e=>e.preventDefault());

function actionNow(now){
  if(P.held)return 'held';
  if(P.mode==='climb')return 'climb';
  if(P.mode==='hang')return 'hang';
  if(!P.ground)return P.thrown&&Math.abs(P.spin)>120?'thrown':P.vy<-150?'ascend':P.vy>150?'fall':'midair';
  if(now<P.happyUntil)return 'pet';
  if(now<P.landUntil)return 'land';
  return P.mode==='walk'?'walk':P.mode==='sit'?'sit':P.mode==='sleep'?'sleep':'idle';}
// Without its own picture, climbing turns the picture on its side and the ceiling turns it upside down,
// so the feet always point at the edge it's holding on to. Pictures are assumed to face right unless set otherwise.
function pose(a,r){
  let R=0,fx=S.flip?P.face:1;
  if(a==='climb'){fx=P.side==='l'?-1:1;if(!r.own)R=P.side==='l'?90:-90;}
  else if(a==='hang'){fx=P.dir;if(!r.own){R=180;fx=-P.dir;}}
  if(custom()&&S.facesLeft)fx=-fx;
  return {R,fx};}
// size the buddy for the current picture; when the size changes, keep the edge it's standing or holding on fixed
function layout(force){
  const iw=Math.max(30,Math.min(320,+S.size||80)),ih=Math.round(iw*(aspect.get(shown.url)||(shown.url===BISTY_IMG?301/156:1)));
  const side=Math.abs(shown.R)===90,w=side?ih:iw,h=side?iw:ih;
  if(!force&&w===P.w&&h===P.h&&iw===shown.iw&&ih===shown.ih)return;
  const cx=P.x+P.w/2,cy=P.y+P.h/2,bottom=P.y+P.h,right=P.x+P.w;
  if(P.mode==='climb'){P.y=cy-h/2;P.x=P.side==='l'?0:right-w;}
  else if(P.mode==='hang'){P.x=cx-w/2;}
  else if(P.ground){P.x=cx-w/2;P.y=bottom-h;}
  else{P.x=cx-w/2;P.y=cy-h/2;}
  P.w=w;P.h=h;shown.iw=iw;shown.ih=ih;
  if(el){el.style.width=w+'px';el.style.height=h+'px';rot.style.width=iw+'px';rot.style.height=ih+'px';rot.style.left=((w-iw)/2)+'px';rot.style.top=((h-ih)/2)+'px';}
  clamp();}
function clamp(){const W=innerWidth,H=innerHeight;P.x=Math.max(0,Math.min(W-P.w,P.x));if(P.y>H-P.h)P.y=H-P.h;}

// ---------- visibility ----------
function drop(x){P.mode='air';P.ground=false;P.x=x!=null?x:innerWidth*(.62+Math.random()*.2)-P.w/2;P.vx=(Math.random()-.5)*120;P.vy=0;P.thrown=false;clamp();P.y=-P.h-10;}

// ---------- input ----------
function down(e){if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();e.stopPropagation();
  try{el.setPointerCapture(e.pointerId);}catch{}
  P.held={id:e.pointerId,ox:e.clientX-P.x,oy:e.clientY-P.y};P.mode='held';P.ground=false;P.vx=P.vy=0;P.lastTouch=performance.now();
  P.samples=[{x:e.clientX,y:e.clientY,t:performance.now()}];P.downAt=performance.now();P.downX=e.clientX;P.downY=e.clientY;P.moved=0;}
function move(e){if(!P.held||e.pointerId!==P.held.id)return;e.preventDefault();
  const nx=e.clientX-P.held.ox,ny=e.clientY-P.held.oy;P.tilt+=((nx-P.x)*.9-P.tilt)*.35;
  P.x=nx;P.y=ny;P.moved=Math.max(P.moved,Math.hypot(e.clientX-P.downX,e.clientY-P.downY));
  const t=performance.now();P.samples.push({x:e.clientX,y:e.clientY,t});while(P.samples.length>2&&t-P.samples[0].t>90)P.samples.shift();}
function up(e){if(!P.held||e.pointerId!==P.held.id)return;e.preventDefault();e.stopPropagation();
  try{el.releasePointerCapture(e.pointerId);}catch{}
  const t=performance.now(),a=P.samples[0],b=P.samples[P.samples.length-1],dt=Math.max(16,b.t-a.t)/1000;
  let vx=(b.x-a.x)/dt,vy=(b.y-a.y)/dt;if(t-b.t>80){vx=0;vy=0;}
  const cap=3200,m=Math.hypot(vx,vy);if(m>cap){vx*=cap/m;vy*=cap/m;}
  if(P.moved<6&&t-P.downAt<300){release(0,0);pet();}else release(vx,vy);}
function release(vx,vy){P.held=null;P.vx=vx;P.vy=vy;P.mode='air';P.ground=false;P.thrown=Math.hypot(vx,vy)>700;P.spin=Math.max(-900,Math.min(900,vx*.35));if(Math.abs(vx)>40)P.face=vx>0?1:-1;}
function pet(){P.happyUntil=performance.now()+1300;hearts(5);if(P.ground){P.vy=-520;P.ground=false;P.mode='air';}}
function particle(text,color,cls){const h=document.createElement('span');h.className='fqb-heart'+(cls?' '+cls:'');h.textContent=text;
  h.style.left=(P.x+P.w*(.3+Math.random()*.4))+'px';h.style.top=(P.y+P.h*.2)+'px';h.style.setProperty('--dx',((Math.random()-.5)*60)+'px');h.style.color=color;
  document.body.appendChild(h);setTimeout(()=>h.remove(),1900);}
function hearts(n){const grumpy=!custom();for(let i=0;i<n;i++)setTimeout(()=>{if(!visible)return;
  particle((grumpy?['💢','!','💢','#']:['♥','♥','✦','♥'])[i%4],(grumpy?['#e8432e','#f7a928','#e8432e','#5b3a24']:['#ff6fb5','#b48cff','#ffb347','#5cc9b0'])[i%4]);},i*90);}

// ---------- behaviour ----------
function startClimb(side,now){P.mode='climb';P.side=side;P.ground=false;P.vx=P.vy=0;P.tilt=0;P.spin=0;P.thrown=false;P.moving=true;P.next=now+rnd(900,3200);}
function letGo(push){P.mode='air';P.ground=false;P.vx=push;P.vy=push?-120:0;P.thrown=false;P.next=0;}
function step(now,dt){
  const W=innerWidth,H=innerHeight,speed=P.w/120;
  if(P.held){P.tilt*=Math.pow(.02,dt);}
  else if(P.mode==='climb'){
    P.x=P.side==='l'?0:W-P.w;P.y=Math.min(P.y,H-P.h);
    if(P.moving)P.y-=CLIMB*Math.max(.6,speed)*dt;
    if(P.y<=0){P.y=0;if(Math.random()<.7){P.mode='hang';P.dir=P.side==='l'?1:-1;P.moving=true;P.next=now+rnd(1500,4000);}else letGo(0);}
    else if(now>P.next){const r=Math.random();if(r<.45){P.moving=!P.moving;P.next=now+rnd(700,2600);}else if(r<.8)P.next=now+rnd(900,2600);else letGo(P.side==='l'?220:-220);}}
  else if(P.mode==='hang'){
    P.y=0;if(P.moving)P.x+=P.dir*CRAWL*Math.max(.6,speed)*dt;
    // reached the far corner (only checked in the direction it's crawling, since it starts in a corner)
    if(P.dir<0&&P.x<=0||P.dir>0&&P.x>=W-P.w){P.x=Math.max(0,Math.min(W-P.w,P.x));if(Math.random()<.5){P.dir=-P.dir;P.next=now+rnd(1000,3000);}else letGo(0);}
    else if(now>P.next){const r=Math.random();if(r<.4){P.moving=!P.moving;P.next=now+rnd(800,2500);}else if(r<.75)P.next=now+rnd(1000,3000);else letGo(0);}}
  else{
    const floor=H-P.h;
    if(!P.ground){P.vy+=G*dt;P.x+=P.vx*dt;P.y+=P.vy*dt;P.vx*=Math.pow(.86,dt);P.tilt+=P.spin*dt;P.spin*=Math.pow(.25,dt);}
    if(P.y>=floor){P.y=floor;
      if(P.vy>260){P.hardLanding=P.hardLanding||P.vy>700;P.squash=Math.min(.38,P.vy/3400);P.vy=-P.vy*BOUNCE;P.vx*=.8;P.spin*=.5;}
      else{P.vy=0;if(!P.ground){P.ground=true;P.thrown=false;P.squash=Math.max(P.squash,.12);P.mode='idle';P.landUntil=now+(P.hardLanding?450:250);P.hardLanding=false;P.next=now+rnd(600,1800);}}}
    if(P.y<0&&P.vy<0){P.y=0;P.vy=-P.vy*.4;}
    // thrown hard into a side: sometimes it grabs on instead of bouncing off
    const grab=v=>S.climb&&!P.ground&&Math.abs(v)>420&&P.y>0&&P.y<floor-10&&Math.random()<.45;
    if(P.x<0){P.x=0;if(P.vx<0){if(grab(P.vx)){startClimb('l',now);P.squash=.15;}else{P.vx=-P.vx*WALL;P.spin=-P.spin;}}P.face=1;if(P.mode==='walk')wallHit('l',now);}
    if(P.x>W-P.w){P.x=W-P.w;if(P.vx>0){if(grab(P.vx)){startClimb('r',now);P.squash=.15;}else{P.vx=-P.vx*WALL;P.spin=-P.spin;}}P.face=-1;if(P.mode==='walk')wallHit('r',now);}
    if(P.ground){
      P.tilt*=Math.pow(.0005,dt);P.spin=0;
      if(P.mode==='walk'){P.vx=P.face*WALK*speed;P.x+=P.vx*dt;if(now>P.next)rest(now);}
      else if(P.mode==='sit'||P.mode==='sleep'){P.vx=0;if(now>P.next)P.mode==='sleep'?wake(now):sleepOrStand(now);}
      else{P.vx=0;if(S.wander&&now>P.next)decide(now);}}}
  if(P.mode==='sleep'&&P.ground&&now-P.lastZ>1400){P.lastZ=now;particle('z','#8fb3ff','z');}
  P.squash*=Math.pow(.004,dt);
}
function decide(now){const r=Math.random(),bored=now-P.lastTouch>40000;
  if(r<.45){P.mode='walk';P.face=Math.random()<.5?-1:1;P.next=now+rnd(1400,4000);}
  else if(r<.6){P.vy=-560-Math.random()*240;P.vx=(Math.random()-.5)*160;P.ground=false;P.mode='air';}
  else if(r<.8){P.mode='sit';P.next=now+rnd(3500,9000);}
  else if(bored&&r<.9){P.mode='sleep';P.next=now+rnd(12000,35000);}
  else P.next=now+rnd(1500,3500);}
function rest(now){P.mode='idle';P.vx=0;P.next=now+rnd(1800,5000);}
function sleepOrStand(now){if(now-P.lastTouch>40000&&Math.random()<.35){P.mode='sleep';P.next=now+rnd(12000,35000);}else rest(now);}
function wake(now){P.mode='idle';P.next=now+rnd(800,2000);}
function wallHit(side,now){if(S.climb&&S.wander&&Math.random()<.5)startClimb(side,now);else{P.face=side==='l'?1:-1;}}

function render(now){
  if(!el)return;
  const a=actionNow(now),r=resolve(a),{R,fx}=pose(a,r);
  if(r.url!==shown.url){art.replaceChildren(imgFor(r.url));}
  const changed=r.url!==shown.url||R!==shown.R;shown={...shown,url:r.url,action:a,own:r.own,R,fx};
  if(changed)layout(true);
  // procedural squash, stretch, tilt and wobble only for pictures standing in for an action they weren't drawn for
  const fx_=!r.own,air=!P.held&&!P.ground&&P.mode==='air',stretch=fx_&&air?Math.min(.16,Math.abs(P.vy)/6000):0;
  const sq=fx_?P.squash:0,sy=1-sq+stretch,sx=1+sq*.9-stretch*.6;
  const tilt=fx_?Math.max(-70,Math.min(70,P.held?P.tilt*.6:P.tilt)):0;drawn={sx,sy,tilt};
  el.style.transform=`translate(${P.x.toFixed(1)}px,${P.y.toFixed(1)}px) rotate(${tilt.toFixed(1)}deg)`;
  rot.style.transform=R?`rotate(${R}deg)`:'';
  art.style.transform=`scale(${(sx*fx).toFixed(3)},${sy.toFixed(3)})`;
  const c=el.classList;c.toggle('fx',fx_);c.toggle('walk',a==='walk');c.toggle('held',!!P.held);c.toggle('air',air);c.toggle('happy',a==='pet'||now<P.happyUntil);c.toggle('sit',a==='sit');c.toggle('sleep',a==='sleep');
  el.dataset.action=a;}

function paint(ctx){const img=art.querySelector('img');if(!img||!img.complete||!img.naturalWidth)return;const {iw,ih,R,fx}=shown;
  ctx.save();try{ctx.translate(P.x+P.w/2,P.y+P.h/2);ctx.rotate((drawn.tilt+R)*Math.PI/180);ctx.translate(0,ih/2);ctx.scale(drawn.sx*fx,drawn.sy);
    ctx.shadowColor='rgba(0,0,0,.25)';ctx.shadowOffsetY=3;ctx.shadowBlur=4;ctx.drawImage(img,-iw/2,-ih,iw,ih);}catch{}finally{ctx.restore();}}
return {el,P,step,render,paint,dropped:false,
  drop(cx){P.lastTouch=performance.now();drop(cx!=null?cx-P.w/2:undefined);},
  hide(){if(P.held)release(0,0);},
  reshape(url){if(shown.url===url)layout(true);},
  resize(){layout(true);},
  forget(url){imgs.delete(url);if(shown.url===url)shown.url='';},
  remove(){el.remove();},
  get action(){return shown.action;}};
}

// ---------- settings panel (plain DOM, works inside React hosts too) ----------
function buildPanel(){
  const root=document.createElement('div');root.className='fqb-panel';
  const row=(...kids)=>{const d=document.createElement('div');d.style.cssText='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0';d.append(...kids);return d;};
  const check=(k,label)=>{const l=document.createElement('label');l.style.cssText='display:inline-flex;gap:5px;align-items:center;cursor:pointer';const c=document.createElement('input');c.type='checkbox';c.dataset.k=k;c.onchange=()=>set(k,c.checked);l.append(c,label);return l;};
  const btn=(t,f)=>{const b=document.createElement('button');b.type='button';b.className='win95-btn';b.textContent=t;b.onclick=f;return b;};
  const status=document.createElement('span');status.className='settings-note';status.setAttribute('role','status');
  // one hidden file input, pointed at whichever action is being picked
  const file=document.createElement('input');file.type='file';file.accept='image/png,image/gif,image/webp,image/jpeg,image/svg+xml,image/avif,image/apng';file.style.display='none';
  let picking='idle';const pick=a=>{picking=a;file.click();};
  file.onchange=async()=>{const f=file.files&&file.files[0];file.value='';if(f)status.textContent=await importAction(picking,f);};
  const kindName='fqb-kind-'+Math.random().toString(36).slice(2,7);
  const radio=(v,label)=>{const l=document.createElement('label');l.style.cssText='display:inline-flex;gap:5px;align-items:center;cursor:pointer';const r=document.createElement('input');r.type='radio';r.name=kindName;r.value=v;r.onchange=()=>{if(v==='custom'&&!acts.idle){pick('idle');return;}set('kind',v);};l.append(r,label);return l;};
  const kindP=radio('bisty','Bisty'),kindC=radio('custom','Custom images');
  const thumbCss='width:36px;height:36px;object-fit:contain;border:2px dashed #b9a0f0;border-radius:8px;background:#fff;flex:none';
  const sz=document.createElement('input');sz.type='range';sz.min=40;sz.max=260;sz.step=5;sz.oninput=()=>{set('size',+sz.value);szv.textContent=sz.value+'px';for(const b of buddies)b.resize();};
  const szv=document.createElement('span');
  const removeBtn=btn('Remove copies',()=>{status.textContent=removeCopies();});removeBtn.title='Remove every buddy except the first one';

  // per-action pictures, shown once custom images are on
  const actBox=document.createElement('div');actBox.style.cssText='margin:8px 0;padding:8px;border:1px dashed currentColor;border-radius:6px';
  const actHead=document.createElement('div');actHead.style.cssText='font-weight:700;margin-bottom:2px';actHead.textContent='Action images';
  const actNote=document.createElement('p');actNote.className='settings-note';actNote.style.margin='0 0 6px';
  actNote.textContent='Pick a picture for any action; each one is optional, and an action without one uses the picture shown next to it. GIFs and animated WebP/PNG pictures loop forever. Pictures should face right (or tick the box below if yours face left).';
  const rows={};
  const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:auto auto 1fr auto;gap:4px 8px;align-items:center';
  for(const [a,label,desc] of ACTIONS){
    const th=document.createElement('img');th.alt='';th.style.cssText=thumbCss;
    const txt=document.createElement('div');const b=document.createElement('b');b.textContent=label;const d=document.createElement('div');d.className='settings-note';d.style.cssText='margin:0;font-size:11px';d.textContent=desc;
    const uses=document.createElement('div');uses.className='settings-note';uses.style.cssText='margin:0;font-size:11px;font-style:italic';txt.append(b,d,uses);
    const choose=btn(a==='idle'?'Choose…':'Choose…',()=>pick(a));const clr=btn('✕',async()=>{await removeAction(a);status.textContent=a==='idle'?'Custom images off; back to Bisty.':LABEL[a]+' image removed.';});
    clr.title=a==='idle'?'Remove the Idle image (turns custom images off)':'Remove this image';
    const btns=document.createElement('div');btns.style.cssText='display:flex;gap:4px';btns.append(choose,clr);
    const spacer=document.createElement('span');
    grid.append(th,txt,spacer,btns);rows[a]={th,uses,clr,b};}
  actBox.append(actHead,actNote,grid,
    row(check('facesLeft','My pictures face left'),btn('Remove all action images',async()=>{await removeAllActions();status.textContent='Action images removed; Idle is kept.';})));

  root.append(
    row(check('enabled','Show desktop buddy')),
    row(document.createTextNode('Buddy:'),kindP,kindC),
    actBox,
    row(document.createTextNode('Size'),sz,szv),
    row(check('onlyMenu','Only on menus (hide during matches)'),check('wander','Wander and hop on its own'),check('climb','Climb the sides and top of the screen'),check('flip','Flip to face where it walks'),check('inClips','Show buddy in clips')),
    row(btn('Call buddy',()=>{status.textContent=summon();}),removeBtn,status,file),
    (()=>{const p=document.createElement('p');p.className='settings-note';p.textContent='Drag and throw your buddy; click it to pet it. Call buddy drops in another copy; copies go away when you reload. Pictures are saved in this browser and look best with a transparent background.';return p;})());
  const paint=()=>{for(const c of root.querySelectorAll('input[type=checkbox][data-k]'))c.checked=!!S[c.dataset.k];
    kindP.querySelector('input').checked=!custom();kindC.querySelector('input').checked=custom();
    actBox.hidden=!custom();
    for(const [a] of ACTIONS){const R=rows[a],url=acts[a];
      if(url){R.th.src=url;R.th.style.opacity='1';R.th.title=S.names[a]||'';R.uses.textContent=S.names[a]||'';}
      else{let x=FALLBACK[a];while(x&&!acts[x])x=FALLBACK[x];x=x||'idle';R.th.src=acts[x]||'';R.th.style.opacity='.35';R.uses.textContent='Uses '+LABEL[x];}
      R.clr.disabled=!url;}
    sz.value=S.size;szv.textContent=S.size+'px';
    const n=buddies.length-1;removeBtn.disabled=n<1;removeBtn.textContent=n>0?'Remove copies ('+n+')':'Remove copies';};
  paint();listeners.add(paint);root.addEventListener('keydown',e=>e.stopPropagation());
  // drop the listener if the host removes the panel
  const mo=new MutationObserver(()=>{if(!root.isConnected&&root.dataset.mounted){listeners.delete(paint);mo.disconnect();}if(root.isConnected)root.dataset.mounted='1';});
  setTimeout(()=>{root.dataset.mounted=root.isConnected?'1':'';mo.observe(document.body,{childList:true,subtree:true});},0);
  return root;}

// Draw the buddies into a clip frame. ctx is already in page (CSS pixel) coordinates.
function paintClip(ctx){if(!visible||!S.inClips)return;for(const b of buddies)if(!b.el.hidden)b.paint(ctx);}
function inClips(){return !!(S.enabled&&S.inClips&&visible);}
function start(){if(started)return;started=true;
  const go=()=>{build();loadCustom().then(sync);sync();
    new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',sync);addEventListener('resize',()=>{for(const b of buddies)b.resize();});setInterval(sync,500);};
  if(document.body)go();else document.addEventListener('DOMContentLoaded',go,{once:true});}
return {start,set,summon,removeCopies,paintClip,inClips,importImage,importAction,removeCustom,removeAction,buildPanel,actions:ACTIONS.map(a=>a[0]),
  subscribe:f=>(listeners.add(f),()=>listeners.delete(f)),get settings(){return S;},get hasCustom(){return !!acts.idle;},get count(){return buddies.length;},get action(){return buddies[0]?buddies[0].action:'idle';},
  _test:{loopForever,buddies,get P(){return buddies[0]&&buddies[0].P;}}};
})();
