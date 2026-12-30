import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import { translateText } from "../../shared/i18n/i18n";
import { getLocale, isLanguage } from "../../shared/i18n/locales";
import { download } from "../../infrastructure/browser/download";
import { iconData } from "../../infrastructure/browser/export-image";
import type { ExportSettings as Options } from "./export-data";

import type { Tree } from "../../domain/trees/model";
import { presentationExportRows } from "./export-scope";
import { formatNodeRich,exportTemplateFor,imageUrl, exportedLinkProperties } from "./export-data";

import {richTextRuns,normalizeRichText,type TextMark} from "../../domain/trees/rich-text";
import {measureDocumentPlan,headingFactors} from "./document-format-plan";
import {paginationSeparator} from "./document-pagination";
import {sliceRichText} from "../../domain/trees/rich-template";

export async function createWord(tree: Tree, o: Options) {
  const d = await import("docx");
  const color = o.color.replace("#", "");
  const run = (text: string, heading = false, style:Omit<TextMark,"start"|"end">={}) =>
    new d.TextRun({
      children: text
        .split(/\r?\n/)
        .flatMap((line, index) => (index ? [new d.CarriageReturn(), line] : [line])),
      ...(!heading
        ? { font: o.font, size: o.size * 2, color }
        : o.headingColor
          ? { color: o.headingColor.replace("#", "") }
          : {}),
      ...(style.bold!==undefined?{bold:style.bold}:{}),
      ...(style.italic!==undefined?{italics:style.italic}:{}),
      ...(style.strike!==undefined?{strike:style.strike}:{}),
      ...(style.underline!==undefined?{underline:{type:style.underline?d.UnderlineType.SINGLE:d.UnderlineType.NONE}}:{}),
      ...(style.color?{color:style.color.slice(1)}:{}),
      ...(style.background?{shading:{fill:style.background.slice(1),type:d.ShadingType.CLEAR}}:{}),
      ...(style.size?{size:Math.round(style.size*1.5)}:{}),
      ...(style.font?{font:({"sans-serif":"Arial","serif":"Times New Roman","monospace":"Courier New"})[style.font]}:{}),
      rightToLeft: o.rtl,
    });
  const blocks: any[] = [];
  const linkProperties=exportedLinkProperties(tree);
  const rows = presentationExportRows(tree.nodes, o.orderedRows, o.wordItemsBeforeCategories===true);
  const plan=measureDocumentPlan(tree,o,"word");
  const byId=new Map(rows.map(row=>[row.node.id,row.node]));
  const originals = new Set(rows.filter(({ node }) => !node.shortcutTo).map(({ node }) => node.id));
  const bookmarks = new Map<string, string>();
  for (const { node } of rows)
    if (node.shortcutTo && originals.has(node.shortcutTo) && !bookmarks.has(node.shortcutTo))
      bookmarks.set(node.shortcutTo, "AghsanNode" + (bookmarks.size + 1));
  const unavailable = translateText(
    messages.shortcutOriginalUnavailable,
    isLanguage(o.language) ? o.language : "ar",
  );
  const nameToken = "\0aghsan-node-name\0";
  let firstHeading = true;
  for (const { node: n, depth } of rows) {
    if(plan?.omitted.has(n.id))continue;
    const planned=plan?.lines.get(n.id);
    const template=exportTemplateFor(n,o).template;
    const embedded = o.imageMode === "icon" && /\{\{\s*image\s*\}\}/.test(template) && n.image;
    const anchor = n.shortcutTo ? bookmarks.get(n.shortcutTo) : undefined;
    const heading = n.kind === "category";
    let doc=formatNodeRich(n,o,depth,window.location.origin,embedded?"":undefined,anchor?nameToken:undefined,o.savedExpressionContext,linkProperties);
    if(planned&&planned.ids.length>1){
      for(const id of planned.ids.slice(1)){
        const sibling=byId.get(id)!;
        const next=formatNodeRich(sibling,o,depth,window.location.origin,undefined,undefined,o.savedExpressionContext,linkProperties);
        const offset=doc.text.length+paginationSeparator.length;
        doc={text:doc.text+paginationSeparator+next.text,marks:[...doc.marks,...next.marks.map(m=>({...m,start:m.start+offset,end:m.end+offset}))]};
      }
    }
    if(anchor&&!doc.text.includes(nameToken)){const prefix=nameToken+(doc.text?"\n":"");doc={text:prefix+doc.text,marks:doc.marks.map(m=>({...m,start:m.start+prefix.length,end:m.end+prefix.length}))};}
    if(n.shortcutTo&&!anchor)doc={...doc,text:doc.text+(doc.text?" ":"")+"("+unavailable+")"};
    const imageLink=o.imageMode==="link"&&n.image?imageUrl(n.image,window.location.origin):"";
    const valid=normalizeRichText(doc,doc.text);
    const text=doc.text;
    const tokens=[...(anchor?[{text:nameToken,anchor}]:[]),...(imageLink?[{text:imageLink,anchor:undefined}]:[])];
    function styled(start:number,end:number,link?:string){
      const segment=sliceRichText(valid,start,end)??{text:text.slice(start,end),marks:[]};
      const runs=richTextRuns(segment);
      if(link)return [new d.ExternalHyperlink({link,children:runs.map(r=>run(r.text,heading,r.style))})];
      return runs.map(r=>r.style.href?new d.ExternalHyperlink({link:r.style.href,children:[run(r.text,heading,r.style)]}):run(r.text,heading,r.style));
    }
    function inlineFor(from:number,to:number){
      const inline:any[]=[];
      for(let offset=from;offset<to;){
        const match=tokens.map(token=>({...token,index:text.indexOf(token.text,offset)})).filter(t=>t.index>=0&&t.index+t.text.length<=to).sort((a,b)=>a.index-b.index)[0];
        if(!match){inline.push(...styled(offset,to));break;}
        if(match.index>offset)inline.push(...styled(offset,match.index));
        const end=match.index+match.text.length;
        if(match.anchor){const style=sliceRichText(valid,match.index,end)?.marks[0]??{};inline.push(new d.InternalHyperlink({anchor:match.anchor,children:[valid?run(n.name,heading,style):new d.TextRun({text:n.name,style:"Hyperlink",rightToLeft:o.rtl})]}));}
        else inline.push(...styled(match.index,end,match.text));
        offset=end;
      }
      return inline.length?inline:[run("",heading)];
    }
    const bookmark=bookmarks.get(n.id);
    // Word applies alignment to paragraphs rather than runs. Preserve ordinary
    // carriage returns unless the user assigned explicit line-level alignment.
    const ranges:{start:number;end:number}[]=[];
    if(valid?.marks.some(m=>m.align)){
      let offset=0;
      for(const line of text.split("\n")){ranges.push({start:offset,end:offset+line.length});offset+=line.length+1;}
    }else ranges.push({start:0,end:text.length});
    // A rich expression may start with a missing/blank property before
    // an explicitly aligned name. Word must outline the first paragraph
    // that actually contains a title, not the empty prefix. Keep subsequent
    // paragraphs as content so one category produces at most one TOC entry.
    const headingIndex=heading?ranges.findIndex(range=>text.slice(range.start,range.end).trim().length>0):-1;
    const bookmarkIndex=headingIndex>=0?headingIndex:0;
    for(const [index,range] of ranges.entries()){
      const inline=inlineFor(range.start,range.end);
      // The author's reference documents place the explicit column break
      // before the first text run of the target paragraph, not in an
      // empty paragraph or at the end of the previous list item.
      if(planned?.before==="column"&&index===0)inline.unshift(new d.ColumnBreak());
      const alignment=sliceRichText(valid,range.start,range.end)?.marks.find(m=>m.align)?.align;
      blocks.push(new d.Paragraph({
        children:index===bookmarkIndex&&bookmark?[new d.Bookmark({id:bookmark,children:inline})]:inline,
        bidirectional:o.rtl,
        ...(alignment?{alignment:({start:o.rtl?d.AlignmentType.RIGHT:d.AlignmentType.LEFT,center:d.AlignmentType.CENTER,end:o.rtl?d.AlignmentType.LEFT:d.AlignmentType.RIGHT,justify:d.AlignmentType.JUSTIFIED})[alignment]}:{}),
        spacing:{before:index===0&&headingIndex>=0&&!firstHeading?240:0,after:index===ranges.length-1?100:0},
        ...(planned?.before==="page"&&index===0?{pageBreakBefore:true}:{}),
        ...(index===headingIndex?{heading:("Heading"+Math.min(depth+1,9)) as any}:
          !heading&&index===0?{numbering:{reference:"tree-bullets",level:Math.min(depth,8)}}:
          {indent:{start:heading?0:240*(Math.min(depth,8)+1)}}),
      }));
    }
    if (headingIndex >= 0) firstHeading = false;
    if (embedded) {
      const png = await iconData(n.image);
      blocks.push(
        new d.Paragraph({
          children: [
            new d.ImageRun({
              type: "png",
              data: png.data,
              transformation: { width: png.width, height: png.height },
              altText: { title: n.name, name: n.name, description: n.name },
            }),
          ],
          bidirectional: o.rtl,
        }),
      );
    }
  }
  const margin = o.compact ? 720 : 1440;
  const headingStyles = headingFactors.map((factor, i) => ({
    id: "Heading" + (i + 1),
    name: "heading " + (i + 1),
    basedOn: "Normal",
    next: "Normal",
    quickFormat: true,
    run: {
      size: Math.max(16, Math.round(o.size * factor * 2)),
      color: (
        o.headingColor || ([2, 5, 8].includes(i) ? dataColors.wordHeadingDeep : dataColors.wordHeading)
      ).replace("#", ""),
      bold: i < 3,
      italics: [3, 6, 8].includes(i),
    },
    paragraph: {
      outlineLevel: i,
      keepNext: true,
      spacing: { before: 240, after: 100 },
    },
  }));
  const sectionProperties = {
    type: d.SectionType.NEXT_PAGE,
    column: { count: o.pageColumns, space: 360, equalWidth: true },
    page: {
      margin: { top: margin, bottom: margin, left: margin, right: margin },
    },
  };
  const footer = () =>
    o.pageNumbers
      ? {
          footers: {
            default: new d.Footer({
              children: [
                new d.Paragraph({
                  alignment: d.AlignmentType.CENTER,
                  children: [new d.TextRun({ children: [d.PageNumber.CURRENT] })],
                }),
              ],
            }),
          },
        }
      : {};
  const tocTitle = o.contentsTitle || getLocale(o.language).contentsTitle;
  const sections: any[] = [];
  if (o.toc)
    sections.push({
      properties: sectionProperties,
      ...footer(),
      children: [
        new d.Paragraph({
          style: "TOCHeading",
          children: [run(tocTitle, true)],
          bidirectional: o.rtl,
          spacing: { before: 0, after: 120 },
        }),
        new d.TableOfContents(tocTitle, {
          hyperlink: false,
          headingStyleRange: "1-9",
          tabLeader: d.LeaderType.NONE,
        }),
      ],
    });
  sections.push({
    properties: sectionProperties,
    ...footer(),
    children: blocks,
  });
  const doc = new d.Document({
    creator: messages.aghsan,
    title: tree.name,
    features: { updateFields: true },
    styles: {
      default: { document: { run: { font: o.font, size: o.size * 2, color } } },
      paragraphStyles: [
        ...headingStyles,
        {
          id: "TOCHeading",
          name: "TOC Heading",
          basedOn: "Heading1",
          next: "Normal",
          run: { underline: { type: d.UnderlineType.NONE } },
          paragraph: {
            outlineLevel: 9,
            keepNext: true,
            spacing: { before: 0, after: 120 },
          },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: "tree-bullets",
          levels: Array.from({ length: 9 }, (_, i) => ({
            level: i,
            format: d.LevelFormat.BULLET,
            text: ["•", "○", "▪"][i % 3],
            alignment: o.rtl ? d.AlignmentType.RIGHT : d.AlignmentType.LEFT,
            style: {
              paragraph: { indent: { start: 240 * (i + 1), hanging: 120 } },
            },
          })),
        },
      ],
    },
    sections,
  });
  return d.Packer.toBlob(doc);
}
export type PreparedWord = { blob: Blob; name: string };

export async function exportWord(tree: Tree, o: Options, onReady?: (file: PreparedWord) => void) {
  const blob = await createWord(tree, o);
  const name = tree.name + ".docx";
  onReady?.({ blob, name });
  download(blob, name);
}
