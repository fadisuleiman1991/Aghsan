import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const {dictionary}=await import('../app/translations.ts');
let count=0;
function paths(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?paths(join(dir,e.name)):e.name.endsWith('.tsx')?[join(dir,e.name)]:[]);}
for(const path of paths('app')){const source=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
function visit(node){if(ts.isCallExpression(node)&&node.expression.getText(source)==='$tr'&&node.arguments[0]&&ts.isStringLiteral(node.arguments[0])){const key=node.arguments[0].text;if(/[\u0600-\u06ff]/.test(key)){assert.ok(dictionary[key]?.en,'Missing English: '+key);assert.ok(dictionary[key]?.de,'Missing German: '+key);count++}}ts.forEachChild(node,visit)}visit(source);}
console.log('PASS translations: '+count+' static UI labels covered in English and German; Arabic remains the source language');
