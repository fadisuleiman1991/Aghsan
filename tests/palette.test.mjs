import assert from 'node:assert/strict';
import postcss from 'postcss';
import {readFileSync,readdirSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {themePalettes,paletteCss} from '../app/lib/colors.ts';
registerHooks({resolve(specifier, context, next) {
  return next(specifier === '../translations' ? '../translations.ts' : specifier, context);
}});
const {localeVariableNames} = await import('../app/lib/locales.ts');
const styles=readdirSync('app/styles').filter(f=>f.endsWith('.css')).map(f=>[f,readFileSync('app/styles/'+f,'utf8')]);
for(const [file,text]of styles)postcss.parse(text).walkDecls(d=>assert.ok(!/#[0-9a-f]{3,8}\b|\brgba?\(|\bwhite\b|\bblack\b/i.test(d.value),'Raw color outside central palette: '+file+'/'+d.prop));
const required=new Set(styles.flatMap(([,s])=>[...s.matchAll(/var\(--([\w-]+)/g)].map(m=>m[1])).filter(k=>!k.startsWith('ui-')&&!['node-color','workspace-gutter',...localeVariableNames].includes(k)));
function luminance(hex){const values=hex.match(/[0-9a-f]{2}/gi).slice(0,3).map(v=>{const x=parseInt(v,16)/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return values[0]*.2126+values[1]*.7152+values[2]*.0722;}
for(const [name,tokens]of Object.entries(themePalettes)){
 assert.deepEqual(Object.keys(tokens).sort(),Object.keys(themePalettes.dark).sort());
 for(const key of required)if(key!=='select-chevron-image')assert.ok(key in tokens,`${name} missing ${key}`);
 for(const [key,value]of Object.entries(tokens))for(const match of value.matchAll(/var\(--([\w-]+)/g))assert.ok(match[1] in tokens,`${name}/${key}: unknown alias ${match[1]}`);
 for(const [fg,bg]of [['text','panel'],['badge-text','badge-bg'],['primary-text','accent'],['error-text','error-bg']]){const a=luminance(tokens[fg]),b=luminance(tokens[bg]),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);assert.ok(ratio>=4.5,`${name} ${fg}/${bg} contrast ${ratio}`);}
 assert.ok(paletteCss.includes(`[data-theme="${name}"]`));
}
assert.ok(paletteCss.includes('--select-chevron-image:'));
console.log('PASS palette: every theme defines all interface color roles, CSS has no raw colors, aliases resolve, and text/badge/primary/error contrast passes 4.5:1');
