"use client";
import {useWorkspace} from "../../../workspace/context";
import PermissionGroupsPanel from "./PermissionGroupsPanel";

/** The group tree is the canonical permissions overview; avoid a second
 * incoming/outgoing list or loading redundant broad-grant summaries. */
export default function MyPermissionsDialog(){
 const {tree}=useWorkspace();
 return <div className="operation-menu embedded collab-dialog"><PermissionGroupsPanel focusTreeId={tree?.id}/></div>;
}
