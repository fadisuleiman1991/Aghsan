import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {applyTextMark,clearTextMarks,editRichText,normalizeRichText,normalizeRichValues,safeTextLink,combineRichValues,richTextRuns} from "../src/domain/trees/rich-text.ts";
import {validateNodes} from "../src/domain/trees/tree-validation.ts";
import {normalizeProperties} from "../src/domain/properties/tree-properties.ts";
import {exportObject} from "../src/features/export/export-data.ts";
import RichTextValue from "../src/shared/ui/RichTextValue.tsx";
import {fieldRichText} from "../src/features/tree-editor/components/field-rich-text.ts";

const text="Visit this website";
const doc=applyTextMark(applyTextMark({text,marks:[]},6,10,{bold:true,color:"#123456"}),6,10,{href:"https://example.com"});
const node={id:"n",parentId:null,kind:"item",name:"Node",description:text,descriptionRichText:doc,color:"#123456",image:"",order:0,props:[{id:"p",name:"Long text",value:text,richText:[doc],children:[]}]};
const def={id:"p",name:"Long text",type:"multiline",options:[],children:[]};
test("formatting and links are separate from original plain text; only selected substring becomes link",()=>{
 const html=renderToStaticMarkup(React.createElement(RichTextValue,{doc,text}));
 assert.match(html,/Visit /);assert.match(html,/<a href="https:\/\/example.com\/" target="_blank" rel="noopener noreferrer"[^>]*>this<\/a>/);
 assert.match(html,/website/);assert.match(html,/font-weight:bold/);
 assert.equal(doc.text,text);assert.equal(richTextRuns(doc).map(r=>r.text).join(""),text);
 const clear=clearTextMarks(doc,6,10);
 assert.deepEqual(clear.marks,[]);
});
test("unsafe URLs and style values never render; stale formatting is ignored",()=>{
 for(const value of ["javascript:alert(1)","data:text/html,test","https://user@example.com","//example.com","https://a.com/ with space"])assert.equal(safeTextLink(value),undefined);
 const bad={text,marks:[{start:0,end:5,href:"javascript:alert(1)",color:"url(evil)",size:9999},{start:-1,end:3,bold:true}]};
 assert.equal(normalizeRichText(bad,text),undefined);
 assert.equal(normalizeRichText(doc,"different"),undefined);
 assert.doesNotMatch(renderToStaticMarkup(React.createElement(RichTextValue,{doc:bad,text})),/javascript|evil|<a /);
});
test("native JSON export/validation retains text formatting and multiple values without altering plain fields",()=>{
 const validated=normalizeProperties(validateNodes([node]),[def]);
 assert.equal(validated[0].description,text);
 assert.equal(validated[0].props[0].value,text);
 assert.equal(validated[0].descriptionRichText.marks[0].href,"https://example.com/");
 assert.deepEqual(validated[0].props[0].richText,[validated[0].descriptionRichText]);
 const packet=exportObject({name:"Tree",type:"content",nodes:validated,propertyDefinitions:[def]});
 assert.deepEqual(validateNodes(packet.nodes)[0].descriptionRichText,validated[0].descriptionRichText);
 assert.deepEqual(fieldRichText(validated[0],"p:p",text),validated[0].descriptionRichText);
 assert.equal(fieldRichText(validated[0],"description","a translation"),undefined);
 const combined=combineRichValues([doc],[text,"other"]);
 assert.equal(combined.text,text+" · other");
 assert.deepEqual(normalizeRichValues([doc],["other"]),undefined);
});
test("plain text edits remap untouched spans and don't apply a stale link to replacement text",()=>{
 const prefixed=editRichText(doc,"New "+text);
 assert.equal(prefixed.text,"New "+text);assert.equal(prefixed.marks[0].start,10);
 assert.equal(editRichText(doc,"Visit another website").marks.length,0);
});
test("rich editor and field controls share the horizontal alignment glyphs, mirrored by the shared RTL selector",async()=>{
 const {horizontalTextAlignmentIcons}=await import("../src/shared/ui/text-alignment-icons.ts");
 const {AlignLeft,AlignCenter,AlignRight,AlignJustify}=await import("lucide-react");
 assert.equal(horizontalTextAlignmentIcons.start,AlignLeft);
 assert.equal(horizontalTextAlignmentIcons.center,AlignCenter);
 assert.equal(horizontalTextAlignmentIcons.end,AlignRight);
 assert.equal(horizontalTextAlignmentIcons.justify,AlignJustify);
 const {readFileSync}=await import("node:fs");
 const editor=readFileSync("src/shared/ui/RichTextField.tsx","utf8");
 const fields=readFileSync("src/features/tree-editor/components/FieldTextControls.tsx","utf8");
 for(const key of ["start","center","end"]){assert(editor.includes("horizontalTextAlignmentIcons."+key));assert(fields.includes("horizontalTextAlignmentIcons."+key));}
 assert(editor.includes("card-align-button"));assert(editor.includes("data-card-align="));
 assert(readFileSync("src/shared/styles/property-field-tree.css","utf8").includes('html[dir="rtl"] .card-align-button:is([data-card-align="start"],[data-card-align="end"]) > svg'));
});
test("rich editor uses shared dialog action gap and viewport-constrained flexible panes",async()=>{
 const {readFileSync}=await import("node:fs");
 const tokens=readFileSync("src/shared/styles/tokens.css","utf8");
 const primitives=readFileSync("src/shared/styles/primitives.css","utf8");
 const styles=readFileSync("src/shared/styles/globals.scss","utf8");
 assert.match(tokens,/--ui-dialog-action-gap: var\(--ui-space-8\)/);
 assert.match(primitives,/\.dialog-action-group,\s*\.dialog-footer:has\(> :is\(button, a\) \+ :is\(button, a\)\)\s*\{[^}]*gap: var\(--ui-dialog-action-gap\)/s);
 assert.match(styles,/\.rich-text-panes\s*\{[^}]*flex: 1 1 0;[^}]*grid-template|\.rich-text-panes\s*\{[^}]*grid-template[^}]*flex: 1 1 0;/s);
 assert.match(styles,/\.rich-text-preview\s*\{[^}]*flex: 1 1 0;[^}]*overflow: auto;/s);
 assert.doesNotMatch(styles,/height:25dvh|height:45dvh/);
 assert.match(styles,/grid-template-rows: repeat\(2, minmax\(0, 1fr\)\)/);
});

test("template formatting follows changing reference values, clips literal ranges and ignores unsafe stale marks",async()=>{
 const {projectRichTemplate,sliceRichText}=await import("../src/domain/trees/rich-template.ts");
 const template="Total: {{p:num}} / {{name}}";
 const styled=applyTextMark(applyTextMark({text:template,marks:[]},7,16,{bold:true,color:"#123456"}),19,template.length,{href:"https://example.com"});
 const projected=projectRichTemplate(template,styled,key=>key==="p:num"?"16000":"عنوان");
 assert.equal(projected.text,"Total: 16000 / عنوان");
 assert.equal(richTextRuns(projected).find(r=>r.text==="16000").style.bold,true);
 assert.match(renderToStaticMarkup(React.createElement(RichTextValue,{text:projected.text,doc:projected})),/href="https:\/\/example.com\/"[^>]*>عنوان/);
 assert.equal(sliceRichText(projected,7,12).marks[0].end,5);
 assert.equal(projectRichTemplate(template,{...styled,text:"different"},()=>"X").marks.length,0);
});
test("rich templates and level-scoped export remain portable after property ID remap",async()=>{
 const {adaptTreeSettings}=await import("../src/features/import/tree-settings.ts");
 const {parsePortableSettings}=await import("../src/shared/preferences/portable-settings.ts");
 const source="Label {{p:old}}";
 const rich=applyTextMark({text:source,marks:[]},6,source.length,{bold:true});
 const bundle={format:"aghsan-settings-v1",scope:"tree",values:{
   export:{template:source,templateRichText:rich,levelTemplates:{item:{template:source,richText:rich}}},
 }};
 const dest={nodes:[],propertyDefinitions:[{id:"new-id",name:"Field",children:[]}]};
 const result=adaptTreeSettings(parsePortableSettings(bundle),dest,new Map(),new Map([["old","new-id"]]));
 assert.equal(result.values.export.template,"Label {{p:new-id}}");
 assert.equal(result.values.export.templateRichText.text,result.values.export.template);
 assert.equal(result.values.export.levelTemplates.item.richText.marks[0].end,result.values.export.template.length);
 assert.doesNotThrow(()=>parsePortableSettings(result));
});
