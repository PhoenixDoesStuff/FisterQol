// Rebuilds the QoL runtime bundle with the Dark built-in theme added, and points FisterQoL.user.js at it.
// The original source of the runtime isn't in this repo, so this patches the 2.3.5 bundle (the last one built
// from source) at a few exact spots and fails loudly if any spot isn't found exactly once.
//
// usage (from the repo root):  node tools/build-bundle.js <newVersion>
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const repo = path.join(__dirname, '..');
const ver = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(ver || '')) throw Error('usage: node tools/build-bundle.js <version>');
const BASE = path.join(repo, 'dist', 'fisterqol-bundle-2.3.5-ca6a48bfeb.json');

const b = JSON.parse(fs.readFileSync(BASE, 'utf8'));
let r = b.runtime;
function once(a, rep) { if (r.split(a).length !== 2) throw Error('anchor not found exactly once: ' + a.slice(0, 70)); r = r.replace(a, () => rep); }

const css = fs.readFileSync(path.join(__dirname, 'dark-theme.css'), 'utf8').replace(/\r\n/g, '\n');
const auto = fs.readFileSync(path.join(__dirname, 'dark-auto.js'), 'utf8').replace(/\r\n/g, '\n');

// 1. the theme's CSS and its stylesheet reader
once('\nvar PIXELQUEST_CSS=', '\nvar DARK_CSS=' + JSON.stringify(css) + ';\n' + auto + '\nvar PIXELQUEST_CSS=');

// 2. list it first in the Built-in theme picker
once("THEMES={'track-day':{name:'Track Day',css:TRACKDAY_CSS},",
  "THEMES={'dark':{name:'Dark',css:DARK_CSS,auto:()=>fisterDarkReader.css(),start:()=>fisterDarkReader.start(autoRefresh),stop:()=>fisterDarkReader.stop()},'track-day':{name:'Track Day',css:TRACKDAY_CSS},");

// 3. add the generated rules when the theme is applied, and redo them when the game adds stylesheets later
once("styleEl.textContent=t?t.css:'';",
  "styleEl.textContent=t?t.css+themeAuto(t):'';");
// start / stop a theme's live part (the Dark engine's inline-style watcher) when it's switched on or off
once("if(t)document.documentElement.dataset.fisterBuiltin=id;else delete document.documentElement.dataset.fisterBuiltin;",
  "if(t)document.documentElement.dataset.fisterBuiltin=id;else delete document.documentElement.dataset.fisterBuiltin;\n" +
  " if(liveT!==t){if(liveT&&liveT.stop)try{liveT.stop();}catch{}liveT=t;if(t&&t.start)try{t.start();}catch(e){console.warn('[Fister QoL] theme start failed',e);}}");
once("function apply(){const t=THEMES[id];",
  "let liveT=null;\nfunction themeAuto(t){if(!t.auto)return '';try{return t.auto();}catch(e){console.warn('[Fister QoL] dark theme generator failed',e);return '';}}\n" +
  "let autoTimer=0;function autoRefresh(){clearTimeout(autoTimer);autoTimer=setTimeout(()=>{const t=THEMES[id];if(t&&t.auto&&styleEl&&styleEl.isConnected)styleEl.textContent=t.css+themeAuto(t);},250);}\n" +
  "function watchSheets(ms){for(const m of ms)for(const n of m.addedNodes){if(!n||n.nodeType!==1||(n.id&&/^fister-qol-/.test(n.id)))continue;\n" +
  " if(n.tagName==='STYLE')autoRefresh();else if(n.tagName==='LINK'&&/stylesheet/i.test(n.rel)){if(n.sheet)autoRefresh();n.addEventListener('load',autoRefresh,{once:true});}}}\n" +
  "function apply(){const t=THEMES[id];");
once("mo=new MutationObserver(()=>{if(THEMES[id])place();});",
  "mo=new MutationObserver(ms=>{if(THEMES[id])place();if(THEMES[id]&&THEMES[id].auto)watchSheets(ms);});");

// 4. a Theme Creator template, and the description under the picker
once(" {id:'trackday',name:'Track Day',css:TRACKDAY_CSS,html:''},",
  " {id:'dark',name:'Dark',css:DARK_CSS,html:''},\n {id:'trackday',name:'Track Day',css:TRACKDAY_CSS,html:''},");
once("'Built-in themes restyle the whole game and every QoL overlay, and QoL overlays in clips use them too. Track Day:",
  "'Built-in themes restyle the whole game and every QoL overlay, and QoL overlays in clips use them too. Dark: works like the Dark Reader browser extension, turning every colour in the menus dark while keeping its hue. Track Day:");

// 5. the shimeji-style desktop buddy with per-action pictures replaces the 2.1 buddy module
{
  const startMark = '/* FisterQoL menu buddy: a desktop-pet that lives on the main menu.', endMark = '\n/* UI scanner:';
  const a = r.indexOf(startMark), z = r.indexOf(endMark, a);
  if (a < 0 || z < 0 || r.split(startMark).length !== 2) throw Error('desktop buddy module not found');
  const buddy = fs.readFileSync(path.join(__dirname, 'buddy.js'), 'utf8').replace(/\r\n/g, '\n').trim();
  r = r.slice(0, a) + buddy + '\n' + r.slice(z);
}

// 6. Bad Translator is removed: its module, its QoL > Fun group, its settings, and the translations it saved
{
  const startMark = '// ---- Bad Translator (QoL > Fun)', endMark = '_test:{parseMany,parseSingle,chain,wants,translateMany}};\n})();\n';
  const a = r.indexOf(startMark), z = r.indexOf(endMark, a);
  if (a < 0 || z < 0 || r.split(startMark).length !== 2 || r.split(endMark).length !== 2) throw Error('Bad Translator module not found');
  r = r.slice(0, a) + "// Bad Translator was removed in 2.4.5; forget the translations it saved.\ntry{indexedDB.deleteDatabase('fister-qol-bad-translate');}catch{}\n" + r.slice(z + endMark.length);
}
{
  const startMark = ",jsx('div',{'data-fq-no-translate':'',children:jsxs(FisterThemeGroup,{legend:'Bad Translator',";
  const endMark = "children:'Forget saved translations'})]})})";
  const a = r.indexOf(startMark), z = r.indexOf(endMark, a);
  if (a < 0 || z < 0 || r.split(startMark).length !== 2 || r.split(endMark).length !== 2) throw Error('Bad Translator settings group not found');
  r = r.slice(0, a) + r.slice(z + endMark.length);
}
once("__fisterNative.sP.useEffect(()=>typeof fisterBadTranslate!=='undefined'?fisterBadTranslate.subscribe(()=>refresh(x=>x+1)):undefined,[]);", '');
once('badTranslate:false,badTranslateRounds:1000,', '');
once('badTranslateRounds:[1,1000],', '');
for (const s of ['fisterBadTranslate', 'badTranslate', 'Bad Translator', 'translate.googleapis', '__fisterQolHttpGet'])
  if (s !== 'Bad Translator' ? r.includes(s) : r.split(s).length !== 2) throw Error('Bad Translator leftover: ' + s);

// 7. the UI editor: point at any part of the game and restyle it, saved into a Theme Creator theme
once('\nfunction FisterThemeCreatorPanel(){',
  '\n' + fs.readFileSync(path.join(__dirname, 'ui-editor.js'), 'utf8').replace(/\r\n/g, '\n').trim() + '\n\nfunction FisterThemeCreatorPanel(){');
once("['customization',FisterThemeCreatorPanel]", "['customization',FisterUiEditorPanel],['customization',FisterThemeCreatorPanel]");
once("row([btn(T.picking?'Picking…':'Pick element',()=>T.pick(),T.picking),",
  "row([btn('UI editor…',()=>fisterUiEditor.open()),btn(T.picking?'Picking…':'Pick element',()=>T.pick(),T.picking),");

new Function(r); // syntax check
const out = JSON.stringify({ format: b.format, version: ver, runtime: r, parser: b.parser, bisty: b.bisty });
const sha = crypto.createHash('sha256').update(out, 'utf8').digest('hex');
const name = `fisterqol-bundle-${ver}-${sha.slice(0, 10)}.json`;
fs.writeFileSync(path.join(repo, 'dist', name), out);

const us = path.join(repo, 'FisterQoL.user.js');
let u = fs.readFileSync(us, 'utf8');
u = u.replace(/const QOL_BUNDLE=\{[^\n]*\};/, () => `const QOL_BUNDLE={version:${JSON.stringify(ver)},sha256:${JSON.stringify(sha)},url:"https://raw.githubusercontent.com/PhoenixDoesStuff/FisterQol/main/dist/${name}"};`);
u = u.replace(/^(\/\/ @version\s+)\S+/m, (_, p) => p + ver);
fs.writeFileSync(us, u);
console.log('built dist/' + name);
