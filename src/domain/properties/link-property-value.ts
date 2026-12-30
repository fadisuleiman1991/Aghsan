import {safeTextLink} from "../trees/rich-text";

/** Values use a plain website address or a portable {url,label} JSON string.
 * The label is optional; the actual URL stays independent and round-trippable. */
export type PropertyLink = {url:string;label:string};
export function readPropertyLink(value:string):PropertyLink {
  if(value.startsWith("{")) {
    try {
      const parsed=JSON.parse(value);
      if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed)&&typeof parsed.url==="string"&&
        (parsed.label===undefined||typeof parsed.label==="string")&&Object.keys(parsed).every(k=>k==="url"||k==="label"))
        return {url:parsed.url,label:parsed.label??""};
    } catch {}
  }
  return {url:value,label:""};
}
export function encodePropertyLink(url:string,label:string):string {
  return label?JSON.stringify({url,label}):url;
}
/** Accept a normal website address without requiring the user to type a
 * scheme. Never infer a protocol for relative paths, other schemes, email
 * addresses or pasted credentials. The ordinary rich-text safety check still
 * validates the resulting absolute HTTP(S) destination. */
export function propertyLinkUrl(value:string):string|undefined {
  const address=value.trim();
  if(/^https?:\/\//i.test(address))return safeTextLink(address);
  if(!address||/[\s\u0000-\u001f\u007f]/u.test(address)||address.startsWith('/')||address.startsWith('\\'))return;
  const authority=address.split(/[/?#]/,1)[0];
  if(authority.includes('@')||!/^.+\.[^.:]+(?::\d{1,5})?$/u.test(authority)||authority.includes('\\'))return;
  const href=safeTextLink('https://'+address);
  if(!href)return;
  const host=new URL(href).hostname;
  if(host.startsWith('.')||host.endsWith('.')||host.includes('..'))return;
  return href;
}
export function validatedPropertyLink(value:string):{href:string;label:string}|undefined {
  const {url,label}=readPropertyLink(value);
  const href=propertyLinkUrl(url);
  return href&&label.length<=2000?{href,label:label.trim()||url.trim()}:undefined;
}
/** Both input fields empty means no value, even if an importer or draft
 * represents the empty pair as JSON rather than the canonical empty string. */
export function emptyPropertyLink(value:string):boolean {
  const {url,label}=readPropertyLink(value.trim());
  return !url.trim()&&!label.trim();
}
export function validPropertyLink(value:string):boolean {
  return emptyPropertyLink(value)||!!validatedPropertyLink(value);
}
export function propertyLinkDisplay(value:string):string {
  const link=validatedPropertyLink(value);
  return link?.label??(emptyPropertyLink(value)?"":value);
}
export function propertyLinkSearchValues(value:string):string[] {
  const link=validatedPropertyLink(value);
  return link?[link.label,link.href]:[emptyPropertyLink(value)?"":value];
}
export function propertyLinkIdentity(value:string):string|undefined {
  return validatedPropertyLink(value)?.href;
}
