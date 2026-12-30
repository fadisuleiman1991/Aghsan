import { addImportIssue, type ImportIssue } from "./import-safety";
import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { Node, Property } from "../../domain/trees/model";
import { validateNodes } from "../../domain/trees/model";
import { parseTemplate, normalizeImage } from "./import-mapping";
export function textToNodes(
  text: string,
  options: { template?: string; indent?: number; origin?: string; issues?: ImportIssue[]; presence?: import("./import-match").ImportPresence } = {},
): Node[] {
  const issues=options.issues??[];
  const lines = text
    .replace(/\r/g, "")
    .split("\n")
    .map((line,index)=>({line,index})).filter(({line})=>line.trim())
    .map(({line,index}) => {
      const heading = line.trim().match(/^(#{1,9})\s+(.+)$/);
      const leading =
        line.match(/^\s*/)?.[0].replace(/\t/g, " ".repeat(options.indent || 4)).length || 0;
      const bullet = /^[-*•]\s+/.test(line.trim());
      const clean = (heading ? heading[2] : line.trim()).replace(/^[-*•]\s+/, "");
      return {
        row:index+1,
        indent: heading ? heading[1].length - 1 : leading,
        heading: !!heading,
        bullet,
        text: clean,
      };
    });
  const nodes: Node[] = [],
    stack: { id: string; indent: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    while (stack.length && stack.at(-1)!.indent >= line.indent) stack.pop();
    const hasChildren = !!lines[i + 1] && lines[i + 1].indent > line.indent;
    const category = line.heading || (!line.bullet && (/[:：]$/.test(line.text) || hasChildren));
    const full = (category ? line.text.replace(/[:：]$/, "") : line.text).trim();
    if (!full) {
      addImportIssue(issues,"repair",messages.importSafetyMissingName,String(line.row),line.text,messages.importSafetySkipped);
      continue;
    }
    const fields = parseTemplate(full, options.template || "{{name}}");
    const affected=String(line.row)+" · "+full.slice(0,200).toWellFormed();
    const truncate=(value:string,length:number,field:string)=>{
      const result=value.slice(0,length).toWellFormed();
      if(result!==value)addImportIssue(issues,"repair",messages.importSafetyTruncated,affected+" / "+field,value,result);
      return result;
    };
    if(options.template&&options.template!=="{{name}}"&&Object.keys(fields).length===1&&fields.name===full&&/\{\{[^{}]+\}\}.*\{\{/.test(options.template))
      addImportIssue(issues,"repair",messages.importSafetyNoMatchTemplate,affected,full,fields);
    const name = fields.name || full;
    const props: Property[] = Object.entries(fields)
      .filter(([key]) => key.startsWith("p:"))
      .map(([key, value]) => ({
        id: key.slice(2),
        name: key.slice(2),
        value: truncate(value,10000,key),
        children: [],
      }));
    if (fields.props)
      for (const part of fields.props.split(/،\s*|;\s*/)) {
        const split = part.indexOf(":");
        if (split > 0)
          props.push({
            id: crypto.randomUUID(),
            name: truncate(part.slice(0,split).trim(),200,messages.name),
            value: truncate(part.slice(split+1).trim(),10000,messages.value),
            children: [],
          });
        else if(part.trim())addImportIssue(issues,"repair",messages.importSafetyOmittedField,affected,part,messages.importSafetySkipped);
      }
    const segments = name.match(/[\s\S]{1,19000}/g) || [];
    if(segments.length>1)addImportIssue(issues,"repair",messages.importSafetySplit,affected,name,segments.length);
    if(fields.color&&!/^#[0-9a-f]{6}$/i.test(fields.color))
      addImportIssue(issues,"repair",messages.importSafetyColor,affected,fields.color,dataColors.node);
    if(fields.image&&!normalizeImage(fields.image,options.origin||"https://example.invalid"))
      addImportIssue(issues,"block",messages.importSafetyMissingMedia,affected,fields.image);
    const id = crypto.randomUUID();
    for (let j = 0; j < segments.length; j++) {
      const content = segments[j],
        node: Node = {
          id: j === 0 ? id : crypto.randomUUID(),
          parentId: stack.at(-1)?.id || null,
          kind: category ? "category" : "item",
          name: content.length>200?truncate(content,197,messages.name)+"…":content,
          color: /^#[0-9a-f]{6}$/i.test(fields.color || "") ? fields.color : dataColors.node,
          image: normalizeImage(fields.image || "", options.origin || "https://example.invalid"),
          description: truncate(fields.description||(content.length>200?content:""),20000,messages.description),
          props,
          order: nodes.length,
        };
      if(options.presence)options.presence[node.id]={
        fields:["description","color","image"].filter(field=>Object.hasOwn(fields,field)&&fields[field]!==""),
        properties:props.map(p=>[p.name]),
      };
      nodes.push(node);
    }
    stack.push({ id, indent: line.indent });
  }
  if (!nodes.length) throw Error(messages.noImportableText);
  return validateNodes(nodes);
}
