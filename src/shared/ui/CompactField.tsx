import { cloneElement,isValidElement,type ReactNode,type ComponentPropsWithoutRef,type ReactElement } from "react";
/** One compact accessible label/control row. Native inputs remain nested in
 * their label; button-based select/color fields receive an accessible name. */
export function CompactField({label,leadingIcon,children,className="",asGroup=false,...props}:ComponentPropsWithoutRef<"label">&{label:ReactNode;leadingIcon?:ReactNode;children:ReactNode;asGroup?:boolean}){
  let control=children;
  if(!asGroup&&isValidElement(children)){
    const existing=children.props as Record<string,unknown>;
    const textControl=children.type==="textarea" || children.type==="input" && ["text","search",""].includes(String(existing.type??""));
    const overrides:{"aria-label"?:string;dir?:"auto"}={};
    if(typeof label==="string"&&!existing["aria-label"])overrides["aria-label"]=label;
    if(textControl&&!existing.dir)overrides.dir="auto";
    if(Object.keys(overrides).length)control=cloneElement(children as ReactElement<typeof overrides>,overrides);
  }
  const caption=<span className="compact-field-label">{leadingIcon&&<span className="compact-field-label-icon" aria-hidden="true">{leadingIcon}</span>}{label}</span>;
  const rowClass="compact-field-row "+className;
  // Composite controls (such as a file picker, preview and remove action) must
  // not be enclosed by one native label or clicking the preview may activate an input.
  if(asGroup) return <div role="group" aria-label={typeof label==="string"?label:undefined} data-leading-icon={leadingIcon?true:undefined} className={rowClass}>{caption}<div className="compact-field-control">{control}</div></div>;
  return <label {...props} data-leading-icon={leadingIcon?true:undefined} className={rowClass}>{caption}<span className="compact-field-control">{control}</span></label>;
}
export function CompactFieldGroup({children,className="",columns=1}:{children:ReactNode;className?:string;columns?:1|2}){return <div className={"compact-field-group "+className} data-compact-field-columns={columns}>{children}</div>}
