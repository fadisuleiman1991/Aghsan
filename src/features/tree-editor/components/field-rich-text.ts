import type {Node} from "../../../domain/trees/model";
import { findNodeProperty } from "../../../domain/properties/localized-tree-properties";
import { propertyValues } from "../../../domain/properties/multiple-property-values";
import { combineRichValues, normalizeRichText } from "../../../domain/trees/rich-text";
export function fieldRichText(node:Node,key:string,text:string){
 if(key==="description")return normalizeRichText(node.descriptionRichText,text);
 if(!key.startsWith("p:"))return;
 const property=findNodeProperty(node.props,key.slice(2));
 if(!property?.richText)return;
 const direct=normalizeRichText(property.richText.find(d=>d.text===text),text);
 if(direct)return direct;
 const combined=combineRichValues(property.richText,propertyValues(property));
 return normalizeRichText(combined,text);
}
