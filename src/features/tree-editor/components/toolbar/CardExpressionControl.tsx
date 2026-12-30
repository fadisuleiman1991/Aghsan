"use client";
import { Braces } from "lucide-react";
import ActionButton from "../../../../shared/ui/ActionButton";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";
import { useInterfaceProfile } from "../../../preferences/hooks/useInterfaceProfile";
/** Both library entry points use the ordinary operation menu and navigation. */
export default function CardExpressionControl({scope="tree",disabled=false}:{scope?:"tree"|"general";disabled?:boolean}={}){
  const {$tr,tree,busy,openChildModal}=useWorkspace();
  const {shows}=useInterfaceProfile();
  if(!shows("expressions"))return null;
  const title=$tr(scope==="general"?messages.generalRichExpressions:messages.treeRichExpressions);
  return <ActionButton data-card-expression-toggle={scope} aria-haspopup="dialog" disabled={disabled||busy||scope==="tree"&&!tree}
    onClick={()=>openChildModal(scope==="general"?"generalRichExpressions":"treeRichExpressions")}><Braces size={18} aria-hidden="true"/>{title}</ActionButton>;
}
