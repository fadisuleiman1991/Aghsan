import assert from 'node:assert/strict';
import postcss from 'postcss';
import {workspaceCss} from './helpers/styles.mjs';
import {registerHooks} from 'node:module';
import {themePalettes,paletteCss} from '../src/shared/theme/colors.ts';
registerHooks({resolve(specifier, context, next) {
  return next(specifier.endsWith('/translations') ? specifier + '.ts' : specifier, context);
}});
const {localeVariableNames} = await import('../src/shared/i18n/locales.ts');
const styles=[['src/shared/styles/globals.scss',workspaceCss()]];
for(const [file,text]of styles)postcss.parse(text).walkDecls(d=>assert.ok(!/#[0-9a-f]{3,8}\b|\brgba?\(|\bwhite\b|\bblack\b/i.test(d.value),'Raw color outside central palette: '+file+'/'+d.prop));
// The menu popper supplies layout measurements, not palette roles.
const menuLayoutVariables=['radix-dropdown-menu-trigger-width','radix-dropdown-menu-content-available-width','radix-dropdown-menu-content-available-height','radix-popover-content-available-height','radix-popover-content-available-width'];
const required=new Set(styles.flatMap(([,s])=>[...s.matchAll(/var\(--([\w-]+)/g)].map(m=>m[1])).filter(k=>!k.startsWith('ui-')&&!['node-color','workspace-gutter',...localeVariableNames,...menuLayoutVariables].includes(k)));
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

// A generic label is column-oriented; these dialog checkboxes intentionally override it.
const checkboxLayout = postcss.parse(workspaceCss());
let compactRow = false;
checkboxLayout.walkRules('.dialog-body label.inline-preference-check', rule => {
  const values = Object.fromEntries(rule.nodes.map(d => [d.prop, d.value]));
  compactRow ||= values.display === 'flex' && values['flex-flow'] === 'row nowrap' &&
    values['justify-content'] === 'flex-start' && values['text-align'] === 'start';
});
assert.ok(compactRow, 'export and interface checkbox labels keep a direction-aware row');
