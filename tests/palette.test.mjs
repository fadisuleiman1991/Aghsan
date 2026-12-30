import {readFileSync} from 'node:fs';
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
const menuLayoutVariables=['radix-dropdown-menu-trigger-width','radix-dropdown-menu-content-available-width','radix-dropdown-menu-content-available-height','radix-popover-trigger-width','radix-popover-content-available-height','radix-popover-content-available-width'];
// Component-scoped geometry is defined by the property branch itself.
const branchLayoutVariables = ['property-field-line-gap', 'property-field-disclosure-width', 'card-settings-row-height', 'card-child-depth'];
for (const variable of branchLayoutVariables) assert.match(styles[0][1], new RegExp('--' + variable + '\\s*:'), variable + ' must be defined in CSS');
const required=new Set(styles.flatMap(([,s])=>[...s.matchAll(/var\(--([\w-]+)/g)].map(m=>m[1])).filter(k=>!k.startsWith('ui-')&&!['node-color','workspace-gutter',...localeVariableNames,...menuLayoutVariables,...branchLayoutVariables].includes(k)));
function luminance(hex){const values=hex.match(/[0-9a-f]{2}/gi).slice(0,3).map(v=>{const x=parseInt(v,16)/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return values[0]*.2126+values[1]*.7152+values[2]*.0722;}
for(const [name,tokens]of Object.entries(themePalettes)){
 assert.deepEqual(Object.keys(tokens).sort(),Object.keys(themePalettes.dark).sort());
 for(const key of required)if(key!=='select-chevron-image')assert.ok(key in tokens,`${name} missing ${key}`);
 for(const [key,value]of Object.entries(tokens))for(const match of value.matchAll(/var\(--([\w-]+)/g))assert.ok(match[1] in tokens,`${name}/${key}: unknown alias ${match[1]}`);
 for(const [fg,bg]of [['text','panel'],['badge-text','badge-bg'],['primary-text','accent'],['error-text','error-bg'],['text-replacement-match-text','text-replacement-match-bg']]){const a=luminance(tokens[fg]),b=luminance(tokens[bg]),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);assert.ok(ratio>=4.5,`${name} ${fg}/${bg} contrast ${ratio}`);}
 assert.ok(paletteCss.includes(`[data-theme="${name}"]`));
}
assert.ok(paletteCss.includes('--select-chevron-image:'));
assert.equal(themePalettes.light['field-text-default'],'#000000');
assert.equal(themePalettes.dark['field-text-default'],'var(--text)');
assert.equal(themePalettes.forest['field-text-default'],'var(--text)');
console.log('PASS palette: every theme defines all interface color roles, CSS has no raw colors, aliases resolve, and text/badge/primary/error contrast passes 4.5:1');

// A generic label is column-oriented; shared inline preferences also work outside dialogs.
const checkboxLayout = postcss.parse(workspaceCss());
for (const selector of ['label.inline-preference-check', '.dialog-body label.inline-preference-check']) {
  let compactRow = false;
  checkboxLayout.walkRules(rule => {
    if (!rule.selectors.includes(selector)) return;
    const values = Object.fromEntries(rule.nodes.map(d => [d.prop, d.value]));
    compactRow ||= values.display === 'flex' && values['flex-flow'] === 'row nowrap' &&
      values['align-items'] === 'center' && values['justify-content'] === 'flex-start' && values['text-align'] === 'start';
  });
  assert.ok(compactRow, `${selector} keeps the checkbox beside its text in both directions`);
}

// A consent sentence must be a single inline text element, not three anonymous
// flex items (checkbox, text, anchor and punctuation).
const consentSource = readFileSync(new URL('../src/features/accounts/components/AccountSafetySettings.tsx',import.meta.url), 'utf8');
assert.match(consentSource, /<label className="inline-preference-check terms-consent-row"><input type="checkbox"[^\n]*?\/><span>\{\$tr\(m\.termsAccept\)\} <span className="terms-consent-link">\(<a href="\/terms"[^>]*>\{\$tr\(m\.termsOfUse\)\}<\/a>\)<\/span><\/span><\/label>/);
let termsGroup=false;
checkboxLayout.walkRules('.terms-consent-link',rule=>{termsGroup ||= rule.nodes.some(d=>d.prop==='white-space'&&d.value==='nowrap');});
assert.ok(termsGroup,'the terms link and both parentheses stay together');
