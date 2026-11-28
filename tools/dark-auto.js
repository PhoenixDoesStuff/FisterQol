// Dark theme helper: reads the game's own stylesheets and writes a dark version of every rule that paints a
// light, neutral background (silver, beige, white, pastel) or dark text (black, grey, navy). This covers screens
// the hand-written theme never names, and keeps working when the game adds new ones.
// Vivid colours (gold buttons, red badges, team colours) are left alone.
function fisterDarkAuto(){
 const cv=document.createElement('canvas').getContext('2d');
 const rgb=c=>{c=String(c||'').trim();if(!c||/var\(|currentcolor|inherit|initial|unset|transparent/i.test(c))return null;
  cv.fillStyle='#010203';cv.fillStyle=c;const v=cv.fillStyle;if(v==='#010203'&&!/^#010203$/i.test(c))return null;
  if(v[0]==='#')return [parseInt(v.slice(1,3),16),parseInt(v.slice(3,5),16),parseInt(v.slice(5,7),16),1];
  const m=v.match(/[\d.]+/g);return m?[+m[0],+m[1],+m[2],m[3]!=null?+m[3]:1]:null;};
 const lum=c=>(0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255,chroma=c=>(Math.max(c[0],c[1],c[2])-Math.min(c[0],c[1],c[2]))/255;
 const mix=(a,b,t)=>'rgb('+[0,1,2].map(i=>Math.round(a[i]*(1-t)+b[i]*t)).join(',')+')';
 const CARD=[35,38,46],WIN=[27,29,35],INSET=[24,26,31],WHITE=[231,233,238];
 // light background -> dark: neutral greys become the theme's card/window colours, pastels keep a hint of their hue
 const darkBg=c=>{if(!c||c[3]<.35)return null;const L=lum(c),C=chroma(c);if(L<.55||C>.4)return null;
  if(C<.08)return L>.95?mix(INSET,c,0):L>.84?mix(CARD,c,0):mix(WIN,c,0);
  return mix(CARD,c,.16);};
 // dark text -> light: greys become the theme's text/sub colours, dark colours (navy headings, dark red) are lightened
 const lightText=c=>{if(!c||c[3]<.35)return null;const L=lum(c),C=chroma(c);if(L>.42)return null;
  if(C<.2)return L<.22?'var(--dk-text)':'var(--dk-sub)';return mix(c,[255,255,255],.62);};
 const firstColor=v=>{const m=String(v||'').match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|\b[a-z]{3,20}\b/gi)||[];for(const x of m){const c=rgb(x);if(c)return c;}return null;};
 const boost=sel=>sel.split(/,(?![^(]*\))/).map(p=>{p=p.trim();if(!p)return p;
  if(/^html\b/.test(p))return p.replace(/^html/,'html:not(#fq-dk)');
  if(/^:root\b/.test(p))return p.replace(/^:root/,':root:not(#fq-dk)');
  return 'html:not(#fq-dk) '+p;}).join(',');
 const out=[];
 const walk=rules=>{for(const r of rules){
  if(r.cssRules&&!r.selectorText){if(r.media&&!matchMedia(r.media.mediaText).matches)continue;walk(r.cssRules);continue;}
  if(!r.selectorText||!r.style)continue;
  const s=r.style,decl=[];
  const bgc=rgb(s.backgroundColor),bgImg=s.backgroundImage||'';
  let bgOut=darkBg(bgc);
  if(bgImg&&/gradient/.test(bgImg)){const stops=(bgImg.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)||[]).map(rgb).filter(Boolean);
   if(stops.length&&stops.every(c=>lum(c)>.55&&chroma(c)<=.4)){decl.push('background-image:none!important');bgOut=bgOut||darkBg(stops[0]);}}
  if(bgOut)decl.push('background-color:'+bgOut+'!important');
  const vivid=bgc&&bgc[3]>.35&&chroma(bgc)>.4;
  const tc=lightText(rgb(s.color));if(tc&&!vivid)decl.push('color:'+tc+'!important');
  for(const side of ['Top','Right','Bottom','Left']){const bc=rgb(s['border'+side+'Color']);if(bc&&lum(bc)>.6&&chroma(bc)<.2){decl.push('border-color:var(--dk-line)!important');break;}}
  if(!decl.length)continue;
  if(/::?(-webkit-|-moz-)/.test(r.selectorText))continue;
  out.push(boost(r.selectorText)+'{'+decl.join(';')+'}');}};
 for(const ss of document.styleSheets){const n=ss.ownerNode;if(n&&n.id&&/^fister-qol-/.test(n.id))continue;
  if(ss.href&&new URL(ss.href,location.href).origin!==location.origin)continue;
  let rules;try{rules=ss.cssRules;}catch{continue;}walk(rules);}
 return '\n/* ---------- generated from the game\'s stylesheets ---------- */\n'+out.join('\n');
}
