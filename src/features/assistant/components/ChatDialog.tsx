"use client";
import FieldMenu from "../../../shared/ui/FieldMenu";
import RequiredMark from "../../../shared/ui/RequiredMark";
import { messages } from "../../../shared/i18n/translations";
import { Send } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";

export default function ChatDialog() {
  const {
    modal,
    tree,
    $tr,
    chatMode,
    setChatMode,
    setChatPlan,
    capabilities,
    chatMessage,
    setChatMessage,
    busy,
    chat,
    chatPlan,
  } = useWorkspace();
  return (
    modal === "chat" &&
    tree && (
      <div className="chat">
        <p>
          {$tr(
            messages.enterARequestToApplyToThe,
          )}
        </p>
        <label>
          {$tr(messages.mode)}
          <FieldMenu
            value={chatMode}
            onValueChange={fieldValue => {
              setChatMode(fieldValue);
              setChatPlan(null);
            }}
          >
            <option value="commands">
              {$tr(messages.commandAssistantWorksLocally)}
            </option>
            <option value="ai">
              {$tr(messages.aiRequiresServiceConnection)}
            </option>
          </FieldMenu>
        </label>
        {chatMode === "ai" && !capabilities.aiEnabled && (
          <p className="service-note">
            {$tr(messages.theAiServiceIsNotConnectedYet)}
          </p>
        )}
        <p className="muted">
          {$tr(
            messages.exampleAddCategoryProgrammingOrAddItem,
          )}
        </p>
        {chatMode === "ai" && (
          <p className="service-note">
            {$tr(
              messages.yourMessageAndSelectedBranchDataWill,
            )}
          </p>
        )}
        <label>
          <span>{$tr(messages.yourMessageToTheAssistant)}<RequiredMark /></span>
          <textarea
            rows={4}
            aria-required="true"
            value={chatMessage}
            onChange={(e) => setChatMessage(e.target.value)}
          />
        </label>
        <button
          className="button primary full"
          disabled={
            busy ||
            !chatMessage.trim() ||
            (chatMode === "ai" && !capabilities.aiEnabled)
          }
          onClick={chat}
        >
          <Send size={16} />
          {$tr(messages.applyRequest)}
        </button>
        {chatPlan && (
          <div className="plan-preview">
            <h3>{chatPlan.summary}</h3>
            <ol>
              {chatPlan.operations.map((op, i) => (
                <li key={i}>
                  <strong>{op.action}</strong>{" "}
                  {op.name ||
                    tree.nodes.find((n) => n.id === op.id)?.name ||
                    op.id}
                </li>
              ))}
            </ol>
            <p role="status">{$tr(messages.theRequestWasAppliedToTheTree)}</p>
          </div>
        )}
      </div>
    )
  );
}
