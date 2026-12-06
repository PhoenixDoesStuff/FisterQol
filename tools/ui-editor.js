/* FisterQoL UI editor: point at any part of the game (menus or the in-game HUD, like the health bar) and change
   its colours, size, position, text or background, or stick images and text onto it or anywhere on screen.
   The edits are saved into a Theme Creator theme as a marked CSS + HTML block, so themes made this way are
   shared, exported and sanitised like any other theme. */
var fisterUiEditor=(()=>{
const T=()=>fisterThemeStudio;
const CSS_A='/* ==FisterQoL UI editor== made in QoL > Customization > UI editor; change it there, not here.\nDATA:',CSS_B='/* ==end UI editor== */';
const HTML_A='<!--fq-ui-editor-->',HTML_B='<!--/fq-ui-editor-->';
const OWN='[data-fq-uied],[data-fq-picker],#fister-qol-theme-layer,[data-fq-theme-inject]';
// Friendly names for the parts of the game people edit most. Anything else gets a name made from its id or class.
const KNOWN=[['#health-bar-container','Health bar'],['#health-bar','Health bar fill'],['#health-label','Health bar text'],['#health-label-dark','Health text (over the fill)'],['#health-label-light','Health text (over the empty part)'],
 ['#crosshair','Crosshair'],['#kill-feed','Kill feed'],['#ping-display','Ping'],['#round-timer','Round timer'],['#killstreak-counter','Killstreak counter'],['#killstreak-count','Killstreak number'],
 ['#killstreak-notification','Power-up popup'],['#parry-notification','Parry ready popup'],['#trapped-notification','Trapped popup'],['#round-overlay','Round banner'],['#killcam-overlay','Killcam'],
 ['#fister-qol-hud','QoL HUD'],['#pause-menu-window','Pause / settings window'],['#settings-tabs','Settings tabs'],['#chat-container','Chat'],['#chat-messages','Chat messages'],['#chat-input','Chat box'],
 ['#scoreboard','Scoreboard'],['#mobile-settings-btn','Mobile settings button']];
const FONTS=[['','Game font'],['Tahoma,Arial,sans-serif','Tahoma'],['Arial,sans-serif','Arial'],['"Comic Sans MS","Comic Sans",cursive','Comic Sans'],['Impact,"Arial Black",sans-serif','Impact'],
 ['"Courier New",monospace','Courier'],['Georgia,serif','Georgia'],['"Trebuchet MS",sans-serif','Trebuchet'],['"Press Start 2P","Lucida Console",monospace','Pixel']];
let edits=[],sel=-1,win=null,box=null,picking=null,status='',force=null,forceStyle=null,peek=false,syncTimer=0;
const listeners=new Set();const emit=()=>{for(const f of listeners)try{f();}catch{}};

// ---------- reading and writing the theme ----------
function parse(css){const a=String(css||'').indexOf(CSS_A);if(a<0)return [];const z=css.indexOf('\n',a+CSS_A.length);
 try{const v=JSON.parse(css.slice(a+CSS_A.length,z<0?undefined:z));return Array.isArray(v)?v.filter(e=>e&&typeof e.sel==='string'):[];}catch{return [];}}
function strip(text,a,b){text=String(text||'');const i=text.indexOf(a);if(i<0)return text;const j=text.indexOf(b,i);return (text.slice(0,i).replace(/\s*$/,'')+(j<0?'':text.slice(j+b.length))).replace(/^\s*\n/,'');}
const num=(v,d)=>{v=Number(v);return Number.isFinite(v)?v:d;};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cssStr=s=>'"'+String(s).replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,'\\A ')+'"';
const colorOk=c=>/^#[0-9a-f]{3,8}$/i.test(String(c||''));
const selOk=s=>{try{document.createDocumentFragment().querySelector(s);return !/[{}<]/.test(s);}catch{return false;}};
function rule(e){const d=[],I='!important';
 if(colorOk(e.color))d.push('color:'+e.color+I);
 if(e.bgImg)d.push('background:'+(colorOk(e.bg)?e.bg+' ':'')+'url("asset:'+e.bgImg+'") center/'+({cover:'cover',contain:'contain',stretch:'100% 100%',tile:'auto'}[e.bgFit]||'cover')+(e.bgFit==='tile'?' repeat':' no-repeat')+I);
 else if(colorOk(e.bg))d.push('background:'+e.bg+I);
 if(num(e.borderW,0)>0)d.push('border:'+num(e.borderW,0)+'px solid '+(colorOk(e.border)?e.border:'#000')+I);
 if(e.radius!=null&&e.radius!=='')d.push('border-radius:'+num(e.radius,0)+'px'+I);
 if(e.opacity!=null&&num(e.opacity,100)<100)d.push('opacity:'+num(e.opacity,100)/100+I);
 if(e.hidden)d.push('visibility:hidden'+I);
 if(num(e.x,0)||num(e.y,0))d.push('translate:'+num(e.x,0)+'px '+num(e.y,0)+'px'+I);
 if(num(e.scale,100)!==100)d.push('scale:'+num(e.scale,100)/100+I);
 if(num(e.rotate,0))d.push('rotate:'+num(e.rotate,0)+'deg'+I);
 if(num(e.fontSize,0)>0&&!e.text)d.push('font-size:'+num(e.fontSize,0)+'px'+I);
 if(e.font)d.push('font-family:'+e.font+I);
 if(e.bold)d.push('font-weight:bold'+I);
 if(colorOk(e.glow))d.push('filter:drop-shadow(0 0 '+Math.max(1,num(e.glowSize,6))+'px '+e.glow+')'+I);
 if(e.relative&&(e.adds||[]).length)d.push('position:relative'+I);
 let out=d.length?e.sel+'{'+d.join(';')+'}\n':'';
 if(typeof e.text==='string'&&e.text!==''){const fs=num(e.fontSize,0)>0?num(e.fontSize,0):num(e.origFont,14);
  out+=e.sel+'{font-size:0'+I+'}\n'+e.sel+'::before{content:'+cssStr(e.text)+I+';font-size:'+fs+'px'+I+';white-space:pre'+I+';display:inline'+I+'}\n';}
 return out;}
function sticker(s,into){const st=['position:absolute','pointer-events:none','z-index:5','white-space:pre','line-height:1.1'];
 st.push('left:'+num(s.left,50)+'%','top:'+num(s.top,50)+'%','translate:calc(-50% + '+num(s.x,0)+'px) calc(-50% + '+num(s.y,0)+'px)');
 if(num(s.rotate,0))st.push('rotate:'+num(s.rotate,0)+'deg');if(num(s.opacity,100)<100)st.push('opacity:'+num(s.opacity,100)/100);
 const into_=into?' data-fq-into="'+esc(into)+'" data-fq-position="append"':'';
 if(s.type==='image')return '<img src="asset:'+esc(s.asset)+'" alt=""'+into_+' style="'+st.join(';')+';width:'+num(s.size,48)+'px;height:auto">';
 st.push('font-size:'+num(s.size,16)+'px','color:'+(colorOk(s.color)?s.color:'#fff'),'font-weight:'+(s.bold?'bold':'normal'));if(s.font)st.push('font-family:'+s.font.replace(/"/g,"'"));
 if(s.outline)st.push('text-shadow:-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000');
 return '<div'+into_+' style="'+st.join(';')+'">'+esc(s.text||'')+'</div>';}
function compile(list){let css='',html='';
 for(const e of list){if(e.sel!=='screen'&&selOk(e.sel))css+=rule(e);for(const s of e.adds||[])html+=sticker(s,e.sel==='screen'?'':e.sel)+'\n';}
 const data=JSON.stringify(list).replace(/\*\//g,'*\\/').replace(/\n/g,' ');
 return {css:CSS_A+data+'\n*/\n'+css+CSS_B,html:html?HTML_A+'\n'+html+HTML_B:''};}
function write(){const D=T().draft;if(!D)return;const c=compile(edits);
 let css=strip(D.css,CSS_A,CSS_B),html=strip(D.html,HTML_A,HTML_B);
 if(edits.length){css=css.replace(/\s*$/,'')+'\n\n'+c.css+'\n';if(c.html)html=html.replace(/\s*$/,'')+(html.trim()?'\n':'')+c.html+'\n';}
 T().updateDraft({css,html});}
// While a slider, colour or text box is in use the panel isn't rebuilt under the mouse; it catches up on 'change'.
function busy(){const a=document.activeElement;return !!(win&&a&&win.contains(a)&&a.localName==='input'&&/^(range|color|text)$/.test(a.type));}
function changed(){clearTimeout(syncTimer);syncTimer=setTimeout(write,120);if(!busy())render();place();}

// ---------- names and selectors ----------
function selectorFor(el){const parts=[];for(let e=el;e&&e.nodeType===1&&e!==document.body&&e!==document.documentElement&&parts.length<5;e=e.parentElement){
  if(e.id&&!/\d{4,}|^:/.test(e.id)){parts.unshift('#'+CSS.escape(e.id));break;}
  let p=e.localName;const cls=[...e.classList].filter(c=>!/^(fister95|fq-|css-|sc-|is-|has-|active|selected|visible|hidden|open)|\d{3,}/.test(c)).slice(0,2);
  if(cls.length)p+='.'+cls.map(c=>CSS.escape(c)).join('.');else{const sib=e.parentElement?[...e.parentElement.children].filter(s=>s.localName===e.localName):[];if(sib.length>1)p+=':nth-of-type('+(sib.indexOf(e)+1)+')';}
  parts.unshift(p);}return parts.join(' > ');}
function nameFor(el,s){for(const [k,n] of KNOWN)if(el.matches&&el.matches(k))return n;
 const txt=el.children.length?'':(el.textContent||'').trim().slice(0,24);
 const base=el.id||[...el.classList].find(c=>!/^(win95|fister95|fq-)/.test(c))||el.localName;
 const nice=String(base).replace(/[-_]+/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2').trim();
 return (nice.charAt(0).toUpperCase()+nice.slice(1))+(txt?' “'+txt+'”':'')||s;}
function els(s){if(s==='screen')return [];try{return [...document.querySelectorAll(s)].filter(e=>!e.closest(OWN));}catch{return [];}}
function cur(){return edits[sel]||null;}

// ---------- selecting ----------
function select(el,s){s=s||selectorFor(el);let i=edits.findIndex(e=>e.sel===s);
 if(i<0){const cs=el?getComputedStyle(el):null;
  edits.push({sel:s,name:el?nameFor(el,s):'Screen',origFont:cs?Math.round(parseFloat(cs.fontSize))||14:14,relative:!!(cs&&cs.position==='static'),leaf:!!(el&&!el.children.length&&(el.textContent||'').trim()),adds:[]});i=edits.length-1;}
 sel=i;setForce(false);status='Selected '+edits[i].name+'.';render();place();}
function pick(){if(picking)return;const bar=document.createElement('div');bar.setAttribute('data-fq-picker','');
 bar.style.cssText='position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:2147483647;background:#c0c0c0;color:#000;border:2px outset #fff;padding:4px 8px;font:12px Tahoma,Arial;max-width:90vw;overflow-wrap:anywhere;pointer-events:none';
 const hl=document.createElement('div');hl.setAttribute('data-fq-picker','');hl.style.cssText='position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #ff2fd6;background:#ff2fd622;box-sizing:border-box;display:none';
 document.body.append(hl,bar);let stack=[],depth=0,lastX=-1,lastY=-1,menus=document.body.classList.contains('in-game')&&!!document.getElementById('pause-menu');
 const show=()=>{const el=stack[depth];if(!el){hl.style.display='none';bar.textContent='Point at the part you want to edit. Esc cancels.';return;}const r=el.getBoundingClientRect();
  Object.assign(hl.style,{display:'block',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  bar.textContent=nameFor(el,'')+'  ('+Math.round(r.width)+'×'+Math.round(r.height)+') · click to edit · scroll for a '+(depth<stack.length-1?'bigger':'smaller')+' part · H '+(menus?'shows':'hides')+' menus · Esc cancels';};
 let mx=-1,my=-1;const move=e=>{mx=e.clientX;my=e.clientY;if(e.clientX===lastX&&e.clientY===lastY)return;lastX=e.clientX;lastY=e.clientY;
  stack=document.elementsFromPoint(e.clientX,e.clientY).filter(el=>!el.closest(OWN)&&el!==document.body&&el!==document.documentElement&&el.localName!=='canvas'&&!el.matches('svg *'));
  // a menu covering the HUD can be skipped: smallest first, so the first one is what's under the pointer
  depth=0;show();};
 const wheel=e=>{if(!stack.length)return;e.preventDefault();e.stopPropagation();depth=Math.max(0,Math.min(stack.length-1,depth+(e.deltaY>0?1:-1)));show();};
 const block=e=>{if(e.target.closest&&e.target.closest('[data-fq-uied]'))return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();};
 const click=e=>{if(e.target.closest&&e.target.closest('[data-fq-uied]'))return;block(e);const el=stack[depth];stop();if(el)select(el);};
 const key=e=>{if(e.code==='KeyH'&&!e.ctrlKey&&!e.altKey){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();menus=!menus;setPeek(true,menus);lastX=-1;move({clientX:mx,clientY:my});return;}
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();stop();status='Picking cancelled.';render();}};
 function stop(){picking=null;removeEventListener('pointermove',move,true);removeEventListener('wheel',wheel,{capture:true});removeEventListener('click',click,true);removeEventListener('keydown',key,true);
  for(const t of ['pointerdown','pointerup','mousedown','mouseup','contextmenu'])removeEventListener(t,block,true);hl.remove();bar.remove();setPeek(false);render();}
 picking={stop};setPeek(true,menus);show();
 addEventListener('pointermove',move,true);addEventListener('wheel',wheel,{capture:true,passive:false});addEventListener('click',click,true);addEventListener('keydown',key,true);
 for(const t of ['pointerdown','pointerup','mousedown','mouseup','contextmenu'])addEventListener(t,block,true);render();}
// While pointing, everything can be hit (the HUD is click-through in the game), and in a match the pause menu
// steps aside so the HUD behind it can be reached (H brings it back to edit the menu itself).
function setPeek(v,menus){peek=!!v;document.documentElement.toggleAttribute('data-fq-uied-peek',peek);
 document.documentElement.toggleAttribute('data-fq-uied-hidemenu',peek&&!!menus);styles();}
// Show a hidden part (the health bar outside a match, say) while you edit it. Not saved.
let forceCss='';
function styles(){if(!forceStyle){forceStyle=document.createElement('style');forceStyle.setAttribute('data-fq-uied','');}
 forceStyle.textContent='html[data-fq-uied-peek] body *:not([data-fq-picker]){pointer-events:auto!important}html[data-fq-uied-hidemenu] #pause-menu{visibility:hidden!important}'+forceCss;
 if(!forceStyle.isConnected)(document.head||document.documentElement).append(forceStyle);}
function setForce(v){force=v?cur():null;forceCss='';
 if(force&&force.sel!=='screen'){const hidden=new Set();for(const el of els(force.sel).slice(0,5))for(let e=el;e&&e!==document.body;e=e.parentElement)if(getComputedStyle(e).display==='none')hidden.add(selectorFor(e));
  if(hidden.size)forceCss=[...hidden].join(',')+'{display:block!important}';}
 styles();render();setTimeout(place,50);}

// ---------- the selection box (drag it to move the part) ----------
function place(){if(!box)return;const e=cur();const el=e&&els(e.sel)[0];if(!win||!el){box.style.display='none';return;}const r=el.getBoundingClientRect();
 if(r.width<1&&r.height<1){box.style.display='none';return;}Object.assign(box.style,{display:'block',left:r.left-2+'px',top:r.top-2+'px',width:r.width+4+'px',height:r.height+4+'px'});}
function makeBox(){box=document.createElement('div');box.setAttribute('data-fq-uied','');box.style.cssText='position:fixed;z-index:2147483645;border:2px dashed #ff2fd6;box-sizing:border-box;pointer-events:none;display:none';
 const h=document.createElement('div');h.title='Drag to move';h.textContent='✥';h.style.cssText='position:absolute;left:-2px;top:-22px;width:20px;height:20px;background:#ff2fd6;color:#fff;font:14px/20px Arial;text-align:center;cursor:move;pointer-events:auto;user-select:none';
 h.addEventListener('pointerdown',ev=>{const e=cur();if(!e)return;ev.preventDefault();ev.stopPropagation();h.setPointerCapture(ev.pointerId);const sx=ev.clientX,sy=ev.clientY,ox=num(e.x,0),oy=num(e.y,0),s=num(e.scale,100)/100||1;
  const mv=m=>{e.x=Math.round(ox+(m.clientX-sx));e.y=Math.round(oy+(m.clientY-sy));for(const el of els(e.sel))el.style.setProperty('translate',e.x+'px '+e.y+'px','important');place();};
  const up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);for(const el of els(e.sel))el.style.removeProperty('translate');changed();};
  h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up);});
 box.append(h);document.body.append(box);}

// ---------- the editor window ----------
const BTN='win95-btn';
function h(tag,props,...kids){const el=document.createElement(tag);for(const [k,v] of Object.entries(props||{})){if(v==null||v===false)continue;
  if(k==='style')el.style.cssText=v;else if(k.startsWith('on'))el.addEventListener(k.slice(2),v);else if(k in el&&k!=='list')el[k]=v;else el.setAttribute(k,v===true?'':v);}
 for(const c of kids.flat())if(c!=null&&c!==false)el.append(c.nodeType?c:String(c));return el;}
const btn=(label,fn,extra)=>h('button',{type:'button',className:BTN,onclick:fn,...extra},label);
const row=(...kids)=>h('div',{style:'display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0'},...kids);
function colorField(label,key,obj){const o=obj||cur();const v=o[key];
 return h('label',{style:'display:inline-flex;gap:4px;align-items:center'},label,h('input',{type:'color',value:colorOk(v)&&v.length===7?v:'#ffffff',oninput:e=>{o[key]=e.target.value;changed();}}),
  colorOk(v)?h('button',{type:'button',title:'Clear',style:'padding:0 4px',onclick:()=>{delete o[key];changed();}},'✕'):h('small',{style:'opacity:.7'},'(game)'));}
function slider(label,key,min,max,def,unit,obj){const o=obj||cur();const v=num(o[key],def);const txt=x=>key==='fontSize'&&!x?'game':x+(unit||'');const out=h('span',{style:'min-width:44px;display:inline-block'},txt(v));
 return h('label',{style:'display:flex;gap:6px;align-items:center;margin:3px 0'},h('span',{style:'min-width:72px'},label),
  h('input',{type:'range',min,max,value:v,style:'flex:1;min-width:80px',oninput:e=>{o[key]=Number(e.target.value);out.textContent=txt(o[key]);changed();}}),out,
  v!==def?h('button',{type:'button',title:'Reset',style:'padding:0 4px',onclick:()=>{delete o[key];changed();}},'↺'):null);}
function select_(label,key,opts,obj,onch){const o=obj||cur();return h('label',{style:'display:inline-flex;gap:4px;align-items:center'},label,
 h('select',{onchange:e=>{o[key]=e.target.value;if(!o[key])delete o[key];onch?onch():changed();}},...opts.map(([v,n])=>h('option',{value:v,selected:(o[key]||'')===v},n))));}
async function addImage(cb){const inp=h('input',{type:'file',accept:'image/*',style:'display:none'});document.body.append(inp);
 inp.onchange=async()=>{const f=inp.files&&inp.files[0];inp.remove();if(!f)return;const D=T().draft;const before=new Set((D&&D.assets||[]).map(a=>a.name));
  await T().addAssets([f]);const after=(T().draft&&T().draft.assets||[]).find(a=>!before.has(a.name));if(!after){status=T().status||'That image could not be added.';render();return;}cb(after.name);changed();};inp.click();}
function stickers(e){const list=e.adds||(e.adds=[]);
 return h('div',{},...list.map((s,i)=>h('fieldset',{style:'margin:4px 0;padding:4px 6px'},h('legend',{},(s.type==='image'?'Image ':'Text ')+(i+1)),
  s.type==='image'?row(h('code',{},s.asset),btn('Change…',()=>addImage(n=>{s.asset=n;}))):row(h('input',{type:'text',value:s.text||'',style:'flex:1;min-width:120px',onkeydown:ev=>ev.stopPropagation(),oninput:ev=>{s.text=ev.target.value;clearTimeout(syncTimer);syncTimer=setTimeout(write,300);}})),
  s.type==='image'?null:row(colorField('Colour','color',s),h('label',{},h('input',{type:'checkbox',checked:!!s.bold,onchange:ev=>{s.bold=ev.target.checked;changed();}}),' Bold'),h('label',{},h('input',{type:'checkbox',checked:!!s.outline,onchange:ev=>{s.outline=ev.target.checked;changed();}}),' Outline'),select_('Font ','font',FONTS,s)),
  slider(s.type==='image'?'Width':'Size','size',4,s.type==='image'?600:160,s.type==='image'?48:16,'px',s),
  slider('Across','left',0,100,50,'%',s),slider('Down','top',0,100,50,'%',s),slider('Nudge X','x',-300,300,0,'px',s),slider('Nudge Y','y',-300,300,0,'px',s),
  slider('Rotate','rotate',-180,180,0,'°',s),slider('Opacity','opacity',0,100,100,'%',s),
  row(btn('Remove',()=>{list.splice(i,1);changed();})))),
  row(btn('+ Text',()=>{list.push({type:'text',text:e.sel==='screen'?'Hello':'Text',size:16,color:'#ffffff',outline:true});changed();}),btn('+ Image…',()=>addImage(n=>list.push({type:'image',asset:n,size:48})))));}
function themeName(){const D=T().draft;return D?D.name||'theme':'';}
function render(){if(!win)return;const body=win.querySelector('[data-fq-uied-body]');const top=body.scrollTop;body.replaceChildren();const D=T().draft,e=cur();
 body.append(row(h('span',{},'Saving into theme: ',h('b',{},themeName())),btn('Save',save),btn('Cancel',cancel)),
  row(btn(picking?'Pointing…':'Pick a part',pick,{disabled:!!picking}),select_('or ','_pick',[['','choose…'],...KNOWN.filter(([k])=>els(k).length).map(([k,n])=>[k,n]),['screen','Anywhere on screen']],{},()=>{}),
  ));
 const pk=body.querySelector('select');pk.onchange=ev=>{const v=ev.target.value;if(!v)return;if(v==='screen')select(null,'screen');else{const el=els(v)[0];if(el)select(el,v);}};
 if(edits.length)body.append(row(h('span',{},'Edited:'),...edits.map((x,i)=>h('button',{type:'button',className:BTN,style:i===sel?'font-weight:bold;border-style:inset':'',onclick:()=>{sel=i;setForce(false);render();place();}},x.name))));
 if(e){const shown=e.sel==='screen'||els(e.sel).some(el=>el.getClientRects().length);
  body.append(h('fieldset',{style:'margin:6px 0;padding:6px'},h('legend',{},e.name),
   e.sel==='screen'?h('p',{style:'margin:2px 0'},'Text and images placed anywhere on the screen, above the game.'):
   [h('div',{style:'font:11px Consolas,monospace;opacity:.75;overflow-wrap:anywhere'},e.sel+' · '+els(e.sel).length+' on this screen'),
    !shown||force===e?row(h('label',{},h('input',{type:'checkbox',checked:force===e,onchange:ev=>setForce(ev.target.checked)}),' Show it while editing'),h('small',{style:'opacity:.75'},'(it’s hidden right now)')):null,
    h('b',{},'Colours'),row(colorField('Text','color'),colorField('Background','bg'),colorField('Glow','glow')),
    colorOk(e.glow)?slider('Glow size','glowSize',1,40,6,'px'):null,
    h('b',{},'Background picture'),row(e.bgImg?h('code',{},e.bgImg):h('small',{},'none'),btn(e.bgImg?'Change…':'Add…',()=>addImage(n=>{e.bgImg=n;})),e.bgImg?btn('Remove',()=>{delete e.bgImg;changed();}):null,
     e.bgImg?select_('Fit ','bgFit',[['','Cover'],['contain','Fit inside'],['stretch','Stretch'],['tile','Tile']]):null),
    h('b',{},'Border'),slider('Width','borderW',0,20,0,'px'),num(e.borderW,0)>0?row(colorField('Colour','border')):null,slider('Rounding','radius',0,60,0,'px'),
    h('b',{},'Size and place'),slider('Scale','scale',10,400,100,'%'),slider('Move X','x',-1500,1500,0,'px'),slider('Move Y','y',-1000,1000,0,'px'),slider('Rotate','rotate',-180,180,0,'°'),slider('Opacity','opacity',0,100,100,'%'),
    row(h('label',{},h('input',{type:'checkbox',checked:!!e.hidden,onchange:ev=>{e.hidden=ev.target.checked;changed();}}),' Hide it')),
    h('b',{},'Text'),slider('Size','fontSize',0,120,0,'px'),row(select_('Font ','font',FONTS),h('label',{},h('input',{type:'checkbox',checked:!!e.bold,onchange:ev=>{e.bold=ev.target.checked;changed();}}),' Bold')),
    e.leaf?row(h('span',{},'Replace text'),h('input',{type:'text',value:e.text||'',placeholder:'(keep the game’s)',style:'flex:1;min-width:120px',onkeydown:ev=>ev.stopPropagation(),
     oninput:ev=>{e.text=ev.target.value;if(!e.text)delete e.text;clearTimeout(syncTimer);syncTimer=setTimeout(write,300);}})):null],
   h('b',{},'Stick text or images on it'),stickers(e),
   row(btn('Undo all changes to this part',()=>{edits.splice(sel,1);sel=-1;setForce(false);changed();}))));}
 else body.append(h('p',{style:'margin:6px 0'},'Pick a part of the game to change it. In a match, press Esc first: the menu steps aside while you point. The health bar and other in-game parts are in the list even when they’re hidden.'));
 body.append(h('p',{role:'status',style:'margin:6px 0 0;min-height:14px;overflow-wrap:anywhere'},status||T().status||''));body.scrollTop=top;}
function open(){const S=T();if(S.draft&&!S.live)S.setLive(true);if(!S.draft){if(S.active&&S.themes.some(t=>t.id===S.active))S.edit(S.active);else{S.newTheme('blank');S.updateDraft({name:'My UI'});}}
 edits=parse(S.draft.css);sel=-1;status='';if(win){render();return;}
 win=h('div',{'data-fq-uied':'',className:'win95-window',role:'dialog','aria-label':'UI editor',style:'position:fixed;right:16px;top:60px;width:min(360px,calc(100vw - 32px));max-height:calc(100vh - 80px);display:flex;flex-direction:column;z-index:2147483640;background:#c0c0c0;color:#000;border:2px outset #fff;font:12px Tahoma,Arial,sans-serif;box-shadow:2px 2px 0 #0006'});
 const title=h('div',{className:'win95-title-bar',style:'display:flex;align-items:center;justify-content:space-between;padding:2px 4px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:bold;cursor:move;user-select:none'},
  h('span',{},'UI editor'),h('button',{type:'button',className:BTN,title:'Save and close (Ctrl+Shift+F8)',style:'padding:0 6px',onclick:save},'✕'));
 const body=h('div',{'data-fq-uied-body':'',className:'win95-content',style:'overflow:auto;padding:6px 8px;flex:1;min-height:0'});win.append(title,body);
 title.addEventListener('pointerdown',ev=>{if(ev.target.closest('button'))return;title.setPointerCapture(ev.pointerId);const r=win.getBoundingClientRect(),dx=ev.clientX-r.left,dy=ev.clientY-r.top;
  const mv=m=>{win.style.left=Math.max(0,Math.min(innerWidth-60,m.clientX-dx))+'px';win.style.top=Math.max(0,Math.min(innerHeight-30,m.clientY-dy))+'px';win.style.right='auto';};
  const up=()=>{title.removeEventListener('pointermove',mv);title.removeEventListener('pointerup',up);};title.addEventListener('pointermove',mv);title.addEventListener('pointerup',up);});
 // keep the game from reacting to typing and clicks in here
 for(const t of ['keydown','keyup','keypress'])win.addEventListener(t,ev=>{if(ev.key!=='Escape')ev.stopPropagation();});
 for(const t of ['pointerdown','mousedown','click','wheel','contextmenu'])win.addEventListener(t,ev=>ev.stopPropagation());
 win.addEventListener('change',()=>setTimeout(()=>{if(!busy())render();}));
 document.body.append(win);if(!box)makeBox();else document.body.append(box);
 unsub=S.subscribe(()=>{if(!S.draft&&win){close();return;}if(!picking&&!win.contains(document.activeElement))render();});
 tick();render();emit();}
let unsub=null,raf=0;function tick(){if(!win)return;place();raf=setTimeout(()=>requestAnimationFrame(tick),100);}
function save(){clearTimeout(syncTimer);write();T().saveDraft();status='';close();}
function cancel(){clearTimeout(syncTimer);T().discard();close();}
function close(){if(picking)picking.stop();setForce(false);if(forceStyle)forceStyle.remove();if(unsub){unsub();unsub=null;}clearTimeout(raf);if(win){win.remove();win=null;}if(box)box.remove();emit();}
function toggle(){if(win)save();else open();}
addEventListener('keydown',e=>{if(e.ctrlKey&&e.shiftKey&&e.code==='F8'){e.preventDefault();e.stopPropagation();toggle();}},true);
addEventListener('resize',()=>place());
return {open,close,toggle,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},get isOpen(){return !!win;},_test:{parse,compile,selectorFor,nameFor,get edits(){return edits;},select,pick}};
})();
function FisterUiEditorPanel(){const R=__fisterNative.sP,q=__fisterNative.q,[,refresh]=R.useState(0);R.useEffect(()=>fisterUiEditor.subscribe(()=>refresh(n=>n+1)),[]);
 return q.jsx('div',{id:'settings-uieditor',className:'fister-qol-content',children:q.jsxs(FisterThemeGroup,{legend:'UI editor',children:[
  q.jsx('p',{className:'settings-note',children:'Point at any part of the game, menus or the in-game HUD like the health bar, and change its colours, size, place, text or background, or stick your own text and pictures on it. Changes are saved into a custom theme, so you can share them from the Theme creator.'}),
  q.jsxs('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'},children:[q.jsx(FisterThemeButton,{onClick:()=>fisterUiEditor.toggle(),children:fisterUiEditor.isOpen?'Save and close UI editor':'Open UI editor'}),q.jsx('span',{className:'settings-note',children:'Ctrl+Shift+F8 opens it anywhere, including in a match.'})]})]})});}
