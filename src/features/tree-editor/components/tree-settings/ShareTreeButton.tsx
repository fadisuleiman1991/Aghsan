"use client";
import {CompactField} from "../../../../shared/ui/CompactField";
import { useRef, useState } from "react";
import { Copy, Share2 } from "lucide-react";
import type { Tree } from "../../../../domain/trees/model";
import { messages } from "../../../../shared/i18n/translations";
import Dialog from "../../../../shared/ui/Dialog";
import {useDialogChild} from "../../../../shared/ui/hooks/useDialogChild";
import ActionButton from "../../../../shared/ui/ActionButton";
import { treeShareUrl, validTreeAddressId } from "../../../../workspace/navigation/tree-address";
import { useWorkspace } from "../../../../workspace/context";
import { shareTreeFromMobile } from "../../../../workspace/navigation/share-tree";

export default function ShareTreeButton({tree,labeled=false,disabled=false}:{tree:Tree;labeled?:boolean;disabled?:boolean}) {
  const { $tr } = useWorkspace();
  const [url, setUrl] = useState("");
  const [feedback, setFeedback] = useState("");
  const child=useDialogChild(!!url);
  const input = useRef<HTMLInputElement>(null);
  const title = $tr(messages.shareTree);
  if (!validTreeAddressId(tree.id)) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback(messages.treeLinkCopied);
    } catch {
      input.current?.focus();
      input.current?.select();
      setFeedback(messages.treeLinkCopyManually);
    }
  }

  async function share(){
    if(disabled)return;
    setFeedback("");
    const link=treeShareUrl(tree.id,window.location.href);
    const title=tree.visibility==="public"?tree.name:$tr(messages.treeLink);
    if(!(await shareTreeFromMobile(window,{title,url:link})))setUrl(link);
  }

  return (
    <>
      {labeled ? <ActionButton type="button" disabled={disabled} onClick={share} aria-haspopup="dialog">
        <Share2 size={17} aria-hidden="true"/>{title}
      </ActionButton> : <button type="button" className="icon-button tree-share-button" title={title}
        aria-label={title} aria-haspopup="dialog" disabled={disabled} onClick={share}>
        <Share2 size={17} aria-hidden="true" />
      </button>}
      {!!url && child.render(
        <Dialog open={child.active} title={title} onCloseRequest={() => setUrl("")}>
          <p className="action-hint">
            {$tr(tree.visibility === "public" ? messages.treeLinkPublic : messages.treeLinkPrivate)}
          </p>
          <CompactField label={$tr(messages.treeLink)}>
              <input
              ref={input}
              type="url"
              readOnly
              dir="ltr"
              value={url}
              onFocus={(event) => event.currentTarget.select()}
            />
          </CompactField>
          <div className="inline">
            <button type="button" className="button primary" onClick={() => void copy()}>
              <Copy size={16} aria-hidden="true" />
              {$tr(messages.copyTreeLink)}
            </button>
            {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
              <button
                type="button"
                className="button"
                onClick={() => {
                  void navigator
                    .share({
                      title: tree.visibility === "public" ? tree.name : $tr(messages.treeLink),
                      url,
                    })
                    .catch((error: unknown) => {
                      if (!(error instanceof DOMException && error.name === "AbortError"))
                        setFeedback(messages.treeLinkCopyManually);
                    });
                }}
              >
                <Share2 size={16} aria-hidden="true" />
                {title}
              </button>
            )}
          </div>
          {feedback && <p role="status">{$tr(feedback)}</p>}
        </Dialog>
      )}
    </>
  );
}
