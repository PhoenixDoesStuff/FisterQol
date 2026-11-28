// Dark theme engine, modelled on the Dark Reader browser extension's "Dynamic" mode.
// It reads every stylesheet on the page and writes an override for each colour it finds: backgrounds become
// dark, text becomes light, borders sit in between, and hues are kept (a green button stays green, just darker).
// Inline style="" colours are handled too, and CSS variables are split per use (background / text / border).
// Images and the 3D game canvas are never touched.
var fisterDarkReader=(()=>{
 const BG={r:24,g:26,b:27},FG={r:232,g:230,b:227};          // Dark Reader's default #181a1b / #e8e6e3
 const MAX_BG_L=.4,MIN_FG_L=.55;
 const SKIP_SHEETS=/^(fister-qol-builtin-theme|fister-qol-custom-theme)$/;

 // ---- colour maths (HSL in 0..1, hue in degrees) ----
 const scale=(x,a,b,c,d)=>c+(x-a)*(d-c)/(b-a);
 function toHsl({r,g,b,a}){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
  if(!d)return {h:0,s:0,l,a};const s=d/(1-Math.abs(2*l-1));let h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360;return {h,s,l,a};}
 function toRgb({h,s,l,a}){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
  const [r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
  return {r:Math.round((r+m)*255),g:Math.round((g+m)*255),b:Math.round((b+m)*255),a};}
 const POLE_BG=toHsl({...BG,a:1}),POLE_FG=toHsl({...FG,a:1});
 function bg({h,s,l,a}){const dark=l<.5,blue=h>200&&h<280,neutral=s<.12||(l>.8&&blue);
  if(dark){const lx=scale(l,0,.5,0,MAX_BG_L);return neutral?{h:POLE_BG.h,s:POLE_BG.s,l:lx,a}:{h,s,l:lx,a};}
  let lx=scale(l,.5,1,MAX_BG_L,POLE_BG.l);if(neutral)return {h:POLE_BG.h,s:POLE_BG.s,l:lx,a};
  let hx=h;if(h>60&&h<180)hx=h>120?scale(h,120,180,135,180):scale(h,60,120,60,105);
  if(hx>40&&hx<80)lx*=.75;return {h:hx,s,l:lx,a};}
 const blueHue=h=>scale(h,205,245,205,220);
 function fg({h,s,l,a}){const light=l>.5,neutral=l<.2||s<.24,blue=!neutral&&h>205&&h<245;
  if(light){const lx=scale(l,.5,1,MIN_FG_L,POLE_FG.l);return neutral?{h:POLE_FG.h,s:POLE_FG.s,l:lx,a}:{h:blue?blueHue(h):h,s,l:lx,a};}
  if(neutral)return {h:POLE_FG.h,s:POLE_FG.s,l:scale(l,0,.5,POLE_FG.l,MIN_FG_L),a};
  return blue?{h:blueHue(h),s,l:scale(l,0,.5,POLE_FG.l,Math.min(1,MIN_FG_L+.05)),a}:{h,s,l:scale(l,0,.5,POLE_FG.l,MIN_FG_L),a};}
 function bd({h,s,l,a}){const dark=l<.5,neutral=l<.2||s<.24;let hx=h,sx=s;
  if(neutral){const p=dark?POLE_FG:POLE_BG;hx=p.h;sx=p.s;}return {h:hx,s:sx,l:scale(l,0,1,.5,.2),a};}
 const MODS={bg,fg,bd};

 // ---- parsing ----
 const cv=document.createElement('canvas').getContext('2d'),parsed=new Map();
 function parse(tok){if(parsed.has(tok))return parsed.get(tok);let out=null;const t=tok.toLowerCase();
  if(!/^(currentcolor|inherit|initial|unset|revert|transparent|none)$/.test(t)){cv.fillStyle='#010203';cv.fillStyle=tok;const v=cv.fillStyle;
   if(v!=='#010203'||t==='#010203'){if(v[0]==='#')out={r:parseInt(v.slice(1,3),16),g:parseInt(v.slice(3,5),16),b:parseInt(v.slice(5,7),16),a:1};
    else{const m=v.match(/[\d.]+/g);if(m)out={r:+m[0],g:+m[1],b:+m[2],a:m[3]!=null?+m[3]:1};}}}
  parsed.set(tok,out);return out;}
 const outCache=new Map();
 function conv(tok,type){const k=type+tok;if(outCache.has(k))return outCache.get(k);const c=parse(tok);let o=tok;
  if(c&&c.a>0){const x=toRgb(MODS[type](toHsl(c)));o=x.a<1?`rgba(${x.r}, ${x.g}, ${x.b}, ${+x.a.toFixed(3)})`:`rgb(${x.r}, ${x.g}, ${x.b})`;}
  outCache.set(k,o);return o;}
 const COLOR_TOKEN=/#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\([^()]*\)|\b[a-z]{3,20}\b/gi;
 // swap every colour in a CSS value for its dark version; url(...) and quoted strings are left untouched.
 // var(--x) becomes var(--fqdr<type>--x, var(--x)): the dark copy of the variable for this use, or the original
 // if no dark copy exists (a variable set somewhere the engine can't see).
 function value(v,type){const keep=[],hold=m=>'\u0000'+(keep.push(m)-1)+'\u0000';
  v=v.replace(/url\((?:[^()]|\([^()]*\))*\)|"[^"]*"|'[^']*'/gi,hold);
  let out='',i=0;
  for(;;){const j=v.indexOf('var(',i);if(j<0){out+=v.slice(i);break;}out+=v.slice(i,j);
   let d=0,k=j+3;for(;k<v.length;k++){if(v[k]==='(')d++;else if(v[k]===')'&&!--d)break;}
   const m=v.slice(j+4,k).match(/^\s*(--[\w-]+)\s*(?:,([\s\S]*))?$/);
   if(!m||m[1].startsWith('--fqdr'))out+=hold(v.slice(j,k+1));
   else out+=hold('var(--fqdr'+type+m[1]+', var('+m[1]+(m[2]!=null?','+value(m[2],type):'')+'))');
   i=k+1;}
  v=out.replace(COLOR_TOKEN,t=>/^(var|calc|url)$/i.test(t)?t:conv(t,type));
  return v.replace(/\u0000(\d+)\u0000/g,(_,i)=>keep[+i]);}
 function typeOf(p){
  if(/^(background|background-color|background-image|box-shadow|text-shadow)$/.test(p))return 'bg';
  if(/^(color|caret-color|fill|text-decoration|text-decoration-color|-webkit-text-fill-color|-webkit-text-stroke-color|text-emphasis-color)$/.test(p))return 'fg';
  if(/^(border|border-(top|right|bottom|left|block|inline)(-(start|end))?(-color)?|border-color|outline|outline-color|column-rule|column-rule-color|stroke)$/.test(p))return 'bd';
  return null;}
 // split "a: b; c: d !important" without breaking on ; inside url() or strings
 function decls(text){const out=[];let depth=0,q=null,start=0;
  for(let i=0;i<=text.length;i++){const ch=text[i];
   if(q){if(ch===q&&text[i-1]!=='\\')q=null;continue;}
   if(ch==='"'||ch==="'"){q=ch;continue;}if(ch==='(')depth++;else if(ch===')')depth--;
   else if((ch===';'||i===text.length)&&depth<=0){const d=text.slice(start,i).trim();start=i+1;const c=d.indexOf(':');
    if(c>0){let p=d.slice(0,c).trim(),v=d.slice(c+1).trim(),imp=false;if(/!\s*important$/i.test(v)){imp=true;v=v.replace(/!\s*important$/i,'').trim();}out.push({p,v,imp});}}}
  return out;}
 const boost=sel=>sel.split(/,(?![^(]*\))/).map(p=>{p=p.trim();if(!p)return p;
  if(/^html\b/i.test(p))return p.replace(/^html/i,'html:not(#fq-dk)');
  if(/^:root\b/.test(p))return p.replace(/^:root/,':root:not(#fq-dk)');
  return 'html:not(#fq-dk) '+p;}).join(',');

 // dark copies of a custom property, one per use; empty when the value has no colours or variables in it
 function varCopies(name,v){if(name.startsWith('--fqdr'))return [];const out=[];
  for(const t of ['bg','fg','bd']){const nv=value(v,t);if(nv!==v)out.push(['--fqdr'+t+name,nv]);}return out;}
 function sheets(){const list=[];for(const ss of document.styleSheets){const n=ss.ownerNode;if(n&&n.id&&SKIP_SHEETS.test(n.id))continue;
  if(ss.href&&new URL(ss.href,location.href).origin!==location.origin)continue;let rules;try{rules=ss.cssRules;}catch{continue;}list.push(rules);}return list;}
 function eachRule(rules,fn){for(const r of rules){if(r.styleSheet){try{eachRule(r.styleSheet.cssRules,fn);}catch{}continue;}
  if(r.selectorText!=null&&r.style)fn(r);else if(r.cssRules)eachRule(r.cssRules,fn);}}

 function css(){
  const all=sheets();
  const walk=rules=>{let out='';for(const r of rules){
   if(r.styleSheet){try{out+=walk(r.styleSheet.cssRules);}catch{}continue;}
   if(r.selectorText!=null&&r.style){if(/:host|::slotted|::part/.test(r.selectorText))continue;let body='';
    for(const {p,v,imp} of decls(r.style.cssText)){const end=imp?' !important;':';';
     if(p.startsWith('--')){for(const [n,nv] of varCopies(p,v))body+=n+':'+nv+end;continue;}
     const t=typeOf(p);if(!t)continue;const nv=value(v,t);if(nv!==v)body+=p+':'+nv+end;}
    if(body)out+=boost(r.selectorText)+'{'+body+'}\n';continue;}
   if(typeof CSSKeyframesRule!=='undefined'&&r instanceof CSSKeyframesRule)continue;
   // @media / @supports / @container: keep the same condition around the overrides
   if(r.cssRules&&r.conditionText!=null){const inner=walk(r.cssRules);if(inner)out+=r.cssText.slice(0,r.cssText.indexOf('{')).trim()+'{\n'+inner+'}\n';continue;}
   if(r.cssRules)out+=walk(r.cssRules);}
   return out;};
  let out='';for(const rules of all)out+=walk(rules);
  return '\n/* ---------- generated from the page\'s stylesheets ---------- */\n'+out;}

 // ---- inline style="" colours ----
 const INLINE=[['bg','backgroundColor','--fqdr-bg','data-fqdr-bg'],['bg','backgroundImage','--fqdr-bgi','data-fqdr-bgi'],['fg','color','--fqdr-fg','data-fqdr-fg'],
  ['bd','borderTopColor','--fqdr-bd','data-fqdr-bd'],['bg','boxShadow','--fqdr-sh','data-fqdr-sh']];
 const seen=new WeakMap();
 function inline(el){const st=el.getAttribute('style');if(st===seen.get(el))return;
  const s=el.style;
  for(const [t,prop,cssVar,attr] of INLINE){const v=s[prop];const nv=v&&!/var\(--fqdr/.test(v)?value(v,t):'';
   if(nv&&nv!==v){if(s.getPropertyValue(cssVar)!==nv)s.setProperty(cssVar,nv);if(!el.hasAttribute(attr))el.setAttribute(attr,'');}
   else if(el.hasAttribute(attr)){el.removeAttribute(attr);s.removeProperty(cssVar);}}
  // custom properties set in style="" (the game sets window title colours this way)
  const want=new Map();for(let i=0;i<s.length;i++){const p=s[i];if(p.startsWith('--')&&!p.startsWith('--fqdr'))for(const [n,nv] of varCopies(p,s.getPropertyValue(p).trim()))want.set(n,nv);}
  for(let i=s.length-1;i>=0;i--){const p=s[i];if(/^--fqdr(bg|fg|bd)--/.test(p)&&!want.has(p))s.removeProperty(p);}
  for(const [n,nv] of want)if(s.getPropertyValue(n).trim()!==nv)s.setProperty(n,nv);
  seen.set(el,el.getAttribute('style'));}
 const COLORISH=/color|background|border|shadow|--/i;
 function scan(root){if(root.nodeType!==1)return;if(root.hasAttribute('style')&&(COLORISH.test(root.getAttribute('style'))||root.hasAttribute('data-fqdr-bg')))inline(root);
  for(const el of root.querySelectorAll('[style]'))if(COLORISH.test(el.getAttribute('style')))inline(el);}
 function clear(){for(const el of document.querySelectorAll('[data-fqdr-bg],[data-fqdr-bgi],[data-fqdr-fg],[data-fqdr-bd],[data-fqdr-sh]'))
  for(const [, ,cssVar,attr] of INLINE){if(el.hasAttribute(attr)){el.removeAttribute(attr);el.style.removeProperty(cssVar);}}
  for(const el of document.querySelectorAll('[style*="--fqdr"]'))for(let i=el.style.length-1;i>=0;i--)if(el.style[i].startsWith('--fqdr'))el.style.removeProperty(el.style[i]);}
 let mo=null,timer=0,ruleCount=0,pending=new Set(),raf=0;
 const countRules=()=>{let n=0;for(const rules of sheets())n+=rules.length;return n;};
 function start(onSheetsChanged){if(mo)return;scan(document.documentElement);
  mo=new MutationObserver(ms=>{for(const m of ms){if(m.type==='attributes')pending.add(m.target);else for(const n of m.addedNodes)if(n.nodeType===1)pending.add(n);}
   if(!raf)raf=requestAnimationFrame(()=>{raf=0;const p=pending;pending=new Set();for(const el of p)if(el.isConnected)scan(el);});});
  mo.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['style']});
  // rules added through insertRule() don't show up as DOM changes, so also watch the rule count
  ruleCount=countRules();timer=setInterval(()=>{const n=countRules();if(n!==ruleCount){ruleCount=n;onSheetsChanged&&onSheetsChanged();}},2000);}
 function stop(){if(mo){mo.disconnect();mo=null;}clearInterval(timer);cancelAnimationFrame(raf);raf=0;pending.clear();clear();}
 return {css,start,stop};
})();
